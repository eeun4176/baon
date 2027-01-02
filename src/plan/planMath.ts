/*
 * planMath.ts · The sums behind the Plan page: what is coming up, what was paid, what is still missing before the next
 * baon, and setting money aside. Uses Home's own numbers (SafeToSpend), so the daily budget is the same on both pages.
 * Utang the student owes is always fully held back (see utang.ts), so it counts as ready. Money is in centavos.
 */
import { manilaDate } from '../budget/days.ts'
import { dailyBudgetFrom, type SafeToSpend } from '../budget/safeToSpend.ts'
import type { Transaction } from '../ledger/ledger.ts'
import { utangList, type Utang } from '../ledger/utang.ts'
import { categoryOf, kindOf, paidWith, savedOf, type SchoolExpense } from './school.ts'

/** One row of "Coming up". */
export interface PlanItem {
  id: string // the record's id; for utang, the borrow entry's
  kind: 'bill' | 'school' | 'utang'
  title: string // for utang, the person
  date?: string // no date = anytime
  amount: number // for utang, what's left to pay
  saved: number // set aside so far
  categoryId?: string // not for utang
  school?: SchoolExpense // the record of a bill or school expense
  utang?: Utang
}

/** One row of the paid list. */
export interface PaidItem {
  id: string // the payment entry's id
  kind: PlanItem['kind']
  title: string
  paidOn: string // Manila day
  amount: number // what was really paid
  categoryId?: string
  payment: Transaction
  school?: SchoolExpense
}

/** By due date, no date last. */
const byDate = (a: PlanItem, b: PlanItem) => (a.date ?? '9999').localeCompare(b.date ?? '9999')

/** Everything still to pay: unpaid bills and school expenses, and utang the student owes, by due date (no date last). */
export function planItems(items: SchoolExpense[], txs: Transaction[]): PlanItem[] {
  return [
    ...items.filter((item) => !paidWith(item, txs)).map((item): PlanItem => ({
      id: item.id, kind: kindOf(item), title: item.title, date: item.dueDate, amount: item.estimatedCentavos, saved: savedOf(item), categoryId: categoryOf(item), school: item,
    })),
    ...utangList(txs).filter((u) => u.owe && u.left > 0).map((u): PlanItem => ({
      id: u.tx.id, kind: 'utang', title: u.tx.person ?? '', date: u.tx.dueDate, amount: u.left, saved: u.left, utang: u,
    })),
  ].sort(byDate)
}

/** What was paid: bills, school expenses and every payment of an utang the student owed, newest first. */
export function paidItems(items: SchoolExpense[], txs: Transaction[]): PaidItem[] {
  const paid = (payment: Transaction) => ({ id: payment.id, paidOn: manilaDate(payment.occurredAt), amount: payment.amountCentavos, payment })
  return [
    ...items.flatMap((item): PaidItem[] => {
      const payment = paidWith(item, txs)
      return payment ? [{ ...paid(payment), kind: kindOf(item), title: item.title, categoryId: categoryOf(item), school: item }] : []
    }),
    ...txs.filter((tx) => tx.kind === 'repay').map((tx): PaidItem => ({ ...paid(tx), kind: 'utang', title: tx.person ?? '' })),
  ].sort((a, b) => Date.parse(b.payment.occurredAt) - Date.parse(a.payment.occurredAt))
}

/** Today's daily budget if `change` centavos were freed (+) or held back (−). */
export function budgetIf(today: SafeToSpend, change: number): number {
  return dailyBudgetFrom(today.readyToSpend + today.spentToday + change, today)
}

/** What must be paid before the next baon (`nextBaon` from nextBaonDay()), and how much of it is ready. */
export function planTotals({ items, today, nextBaon }: { items: PlanItem[]; today: SafeToSpend; nextBaon: string }) {
  const isBefore = (item: PlanItem) => !!item.date && item.date < nextBaon
  const before = items.filter(isBefore)
  const toPay = before.reduce((sum, item) => sum + item.amount, 0)
  const ready = before.reduce((sum, item) => sum + item.saved, 0)
  const gap = toPay - ready
  const free = today.readyToSpend
  const canSet = Math.min(gap, Math.max(0, free)) // never set aside more than the free money
  return {
    before,
    after: items.filter((item) => !isBefore(item)),
    toPay,
    ready,
    gap,
    canSet,
    short: Math.max(0, gap - free), // also when nothing is missing but more is held back than there is
    budgetNow: today.dailyBudget,
    budgetAfter: budgetIf(today, -canSet),
  }
}

/** How much to add to each picked item, in due-date order. Can stop halfway when the free money runs out; items that get nothing are left out. */
export function setAsideParts(items: PlanItem[], ids: string[], free: number): Map<string, number> {
  const parts = new Map<string, number>()
  let left = Math.max(0, free)
  for (const item of [...items].sort(byDate)) {
    if (item.kind === 'utang' || !ids.includes(item.id)) continue
    const part = Math.min(item.amount - item.saved, left)
    if (part > 0) parts.set(item.id, part)
    left -= part
  }
  return parts
}

/**
 * The "Set aside now" switch in Add to Plan: whether the free money is enough, whether the switch is on, and how much
 * is then set aside. Without a choice (`aside`) it's on for something due before the next baon. Switched off by hand
 * (`released`) gives back what was set aside; otherwise an edited item keeps it.
 */
export function asideInfo({ amount, already, date, nextBaon, free, aside, released, editing }: {
  amount: number
  already: number // set aside before this edit
  date: string // '' = none picked yet
  nextBaon: string
  free: number
  aside?: boolean
  released: boolean
  editing: boolean
}): { fits: boolean; aside: boolean; saved: number } {
  const fits = Math.max(0, amount - already) <= Math.max(0, free)
  const on = fits && (aside ?? (!!date && date < nextBaon))
  return { fits, aside: on, saved: on ? amount : editing && !released ? Math.min(already, amount) : 0 }
}
