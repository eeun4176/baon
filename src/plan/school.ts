/*
 * school.ts · Bills and school expenses on Plan: rent, load promo, printing, org fees….
 *
 * Status flow: Planned → Set aside → Paid.
 *   - Only the money set aside is subtracted from safe-to-spend (it stays in the wallet). "Set aside" means
 *     all of it; a planned item can have a part of it (savedCentavos).
 *   - "Paid" is NOT stored: an item is paid when an expense points to it (linkedId).
 *     So paying creates the expense and releases the reservation in one step, it can
 *     never be counted twice, and deleting that expense in History puts it back to what it was.
 *   - The wallet loses what was really paid, but only the part that wasn't set aside is that day's
 *     spending (budgetSpending), so paying a planned bill doesn't make Home say "over".
 * Repeating items (every week / every month: load promo, subscription, dorm rent): paying one adds
 * the next copy with the next due date and ₱0 set aside. Items due within 3 days show on Home ("Heads up").
 */
import * as z from 'zod/mini'
import { addDays, addMonth } from '../budget/days.ts'
import type { Transaction } from '../ledger/ledger.ts'
import type { Vault } from '../vault/vault.ts'
import { tr } from '../i18n/i18n.ts'

const TEMPLATES = [
  { id: 'printing', label: tr('Printing') },
  { id: 'project', label: tr('Project materials') },
  { id: 'org', label: tr('Org / class fee') },
  { id: 'uniform', label: tr('Uniform / PE') },
  { id: 'trip', label: tr('Field trip') },
  { id: 'thesis', label: tr('Thesis / research') },
  { id: 'other', label: tr('Other') },
] as const

export const SchoolExpenseSchema = z.object({
  id: z.string().check(z.minLength(1)),
  title: z.string().check(z.trim(), z.minLength(1), z.maxLength(60)),
  template: z.enum(['printing', 'project', 'org', 'uniform', 'trip', 'thesis', 'other']),
  estimatedCentavos: z.int().check(z.positive()),
  dueDate: z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/)),
  status: z.enum(['planned', 'setAside']), // "paid" is derived, see paidWith()
  repeat: z.optional(z.enum(['weekly', 'monthly'])), // load promo, subscription, rent: paying it adds the next one
  // Added with the new Plan page; older records don't have them, see kindOf(), savedOf() and categoryOf().
  kind: z.optional(z.enum(['bill', 'school'])),
  savedCentavos: z.optional(z.int().check(z.minimum(0))), // the part set aside so far, while 'planned'
  categoryId: z.optional(z.string().check(z.maxLength(40))), // what paying it is logged under
  walletId: z.optional(z.string().check(z.maxLength(60))), // the wallet the student plans to pay from: only what "Paid" starts with
})
export type SchoolExpense = z.infer<typeof SchoolExpenseSchema>
export type Status = SchoolExpense['status'] | 'paid'

/** A bill or a school expense? Older records don't say: the ones that repeat are bills. */
export function kindOf(item: SchoolExpense): 'bill' | 'school' {
  return item.kind ?? (item.repeat ? 'bill' : 'school')
}

/** The category paying it is logged under. Without a saved one: School, or for a bill Load (from its name) or Other. */
export function categoryOf(item: SchoolExpense): string {
  if (item.categoryId) return item.categoryId
  if (kindOf(item) === 'school') return 'school'
  if (/\b(load|wi-?fi|data)\b/i.test(item.title)) return 'load'
  return !item.kind && item.template !== 'other' ? 'school' : 'other' // an older repeating "Org / class fee" stays School
}

/** How much is set aside for it, never more than it costs. */
export function savedOf(item: SchoolExpense): number {
  return item.status === 'setAside' ? item.estimatedCentavos : Math.min(item.savedCentavos ?? 0, item.estimatedCentavos)
}

/** A copy with this much set aside. All of it → status "Set aside", which an older Baon understands too. */
export function withSaved(item: SchoolExpense, centavos: number): SchoolExpense {
  const all = centavos >= item.estimatedCentavos
  return { ...item, status: all ? 'setAside' : 'planned', savedCentavos: !all && centavos > 0 ? centavos : undefined }
}

/** The next copy of a repeating item, due a week or a month after this one, with ₱0 set aside (null if it doesn't repeat). */
export function nextRepeat(item: SchoolExpense): SchoolExpense | null {
  if (!item.repeat) return null
  const dueDate = item.repeat === 'weekly' ? addDays(item.dueDate, 7) : addMonth(item.dueDate)
  return { ...withSaved(item, 0), id: crypto.randomUUID(), dueDate }
}

/** The same turn of a repeating item: same name, repeat and due date. */
const sameTurn = (a: SchoolExpense, b: SchoolExpense) => a.title === b.title && a.repeat === b.repeat && a.dueDate === b.dueDate

/** The next copy to add when paying `item`: null if it doesn't repeat, or that turn is already there (paid or not). */
export function copyToAdd(item: SchoolExpense, items: SchoolExpense[]): SchoolExpense | null {
  const next = nextRepeat(item)
  return next && !items.some((i) => sameTurn(i, next)) ? next : null
}

/** The copy that paying `item` added, to remove when that payment is undone. Left alone once it's paid, edited or has money set aside. */
export function repeatCopy(item: SchoolExpense, items: SchoolExpense[], txs: Transaction[]): SchoolExpense | undefined {
  const next = nextRepeat(item)
  return next ? items.find((i) => sameTurn(i, next) && i.estimatedCentavos === next.estimatedCentavos && i.walletId === next.walletId && savedOf(i) === 0 && !paidWith(i, txs)) : undefined
}

/** Unpaid items due within `days` days (or overdue), soonest first: Home's "Heads up" card. */
export function dueSoon(items: SchoolExpense[], txs: Transaction[], today: string, days = 3): SchoolExpense[] {
  const until = addDays(today, days)
  return sortForList(items, txs).filter((i) => statusOf(i, txs) !== 'paid' && i.dueDate <= until)
}

/** Template label for an id, e.g. "Org / class fee". */
export function templateLabel(id: SchoolExpense['template']): string {
  return TEMPLATES.find((t) => t.id === id)!.label
}

/** The expense that paid this item, if any. */
export function paidWith(item: SchoolExpense, txs: Transaction[]): Transaction | undefined {
  return txs.find((tx) => tx.kind === 'expense' && tx.linkedId === item.id)
}

/** Planned, Set aside or Paid. */
export function statusOf(item: SchoolExpense, txs: Transaction[]): Status {
  return paidWith(item, txs) ? 'paid' : item.status
}

/** Money reserved right now: what's set aside for every unpaid item (goes into safe-to-spend). */
export function setAsideTotal(items: SchoolExpense[], txs: Transaction[]): number {
  return items.reduce((sum, item) => (paidWith(item, txs) ? sum : sum + savedOf(item)), 0)
}

/**
 * The same entries for comparing a day's spending with its budget: a payment counts only for the part that
 * wasn't set aside before. Entries stay even at ₱0, so the day still counts as logged. Wallets need the real ones.
 */
export function budgetSpending(txs: Transaction[], items: SchoolExpense[]): Transaction[] {
  const saved = new Map(items.map((item) => [item.id, savedOf(item)]))
  return txs.map((tx) => {
    const had = tx.kind === 'expense' && tx.linkedId ? saved.get(tx.linkedId) : undefined
    if (!had) return tx
    saved.delete(tx.linkedId!) // used once, by the payment paidWith() finds: a second one counts in full
    return { ...tx, amountCentavos: tx.amountCentavos - Math.min(had, tx.amountCentavos) }
  })
}

/** List order: unpaid by due date (soonest first), then paid (latest payment first). */
export function sortForList(items: SchoolExpense[], txs: Transaction[]): SchoolExpense[] {
  const paidAt = (i: SchoolExpense) => paidWith(i, txs)?.occurredAt
  return [...items].sort((a, b) => {
    const pa = paidAt(a), pb = paidAt(b)
    if (!pa !== !pb) return pa ? 1 : -1
    if (pa && pb) return Date.parse(pb) - Date.parse(pa)
    return a.dueDate.localeCompare(b.dueDate)
  })
}

/** Validates and saves a school expense (insert or update). */
export async function saveSchoolExpense(vault: Vault, item: SchoolExpense): Promise<void> {
  await vault.put('school', item.id, SchoolExpenseSchema.parse(item))
}

/** Loads and validates every school expense. */
export async function loadSchoolExpenses(vault: Vault): Promise<SchoolExpense[]> {
  return z.array(SchoolExpenseSchema).parse(await vault.list('school'))
}
