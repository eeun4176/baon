/*
 * categories.ts · Expense categories and the starter one-tap presets.
 * Quick Add shows the 5 most-used categories plus "More" (design: Fare, Food,
 * Load, School, Shopping, More). One-tap buttons live in presets.ts.
 * Students can add their own categories (e.g. "Milk tea", from Plan → Category limits). They're
 * one encrypted 'settings' record, so they sync; a removed one is kept (marked removed) so old
 * entries still show its name.
 */
import * as z from 'zod/mini'
import type { Transaction, Wallet } from '../ledger/ledger.ts'
import type { IconName } from '../ui/kit.tsx'
import type { Vault } from '../vault/vault.ts'
import { tr } from '../i18n/i18n.ts'

export interface Category {
  id: string
  label: string
  icon: IconName
}

export const CATEGORIES: Category[] = [
  { id: 'fare', icon: 'bus', label: tr('Fare') },
  { id: 'food', icon: 'utensils', label: tr('Food') },
  { id: 'load', icon: 'phone', label: tr('Load') },
  { id: 'school', icon: 'book', label: tr('School') },
  { id: 'shopping', icon: 'shopping-bag', label: tr('Shopping') },
  { id: 'health', icon: 'heart-pulse', label: tr('Health') },
  { id: 'gifts', icon: 'gift', label: tr('Gifts') },
  { id: 'fun', icon: 'party-popper', label: tr('Fun') },
  { id: 'other', icon: 'circle-ellipsis', label: tr('Other') },
]

/** Retired built-in categories kept for existing transactions, limits, and presets. */
export const LEGACY_CATEGORIES: Category[] = [
  { id: 'snacks', icon: 'cup', label: tr('Snacks') },
]

export const MAX_OWN = 10
export const OWN_NAME_MAX = 20
const OwnSchema = z.array(z.object({
  id: z.string().check(z.regex(/^own-[\w-]{1,36}$/)),
  label: z.string().check(z.minLength(1), z.maxLength(OWN_NAME_MAX)),
  removed: z.optional(z.boolean()),
}))
export type OwnCategory = z.infer<typeof OwnSchema>[number]
const RECORD_ID = 'own-categories'

let own: OwnCategory[] = [] // set by the session (setOwnCategories) whenever they load or change

/** Tells every label lookup about the student's own categories. */
export function setOwnCategories(list: OwnCategory[]) {
  own = list
}

/** Validates and saves the student's own categories. */
export async function saveOwnCategories(vault: Vault, list: OwnCategory[]): Promise<void> {
  await vault.put('settings', RECORD_ID, OwnSchema.parse(list))
}

/** Loads the student's own categories (none yet = []). */
export async function loadOwnCategories(vault: Vault): Promise<OwnCategory[]> {
  const raw = await vault.get(RECORD_ID)
  return raw === undefined ? [] : OwnSchema.parse(raw)
}

/** Categories to pick from: the built-in ones, then the student's own (`list`, default the saved ones), "Other" last. */
export function pickableCategories(list = own): Category[] {
  const mine = list.filter((c) => !c.removed).map((c): Category => ({ id: c.id, label: c.label, icon: 'tag' }))
  return [...CATEGORIES.slice(0, -1), ...mine, CATEGORIES[CATEGORIES.length - 1]]
}

/** Category label for an id (falls back to "Other" for unknown ids). */
export function categoryLabel(id: string | undefined): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? LEGACY_CATEGORIES.find((c) => c.id === id)?.label ?? own.find((c) => c.id === id)?.label ?? tr('Other')
}

/** Icon for a category id, including retired built-ins and the student's own. */
export function categoryIcon(id: string | undefined): IconName | undefined {
  return CATEGORIES.find((c) => c.id === id)?.icon ?? LEGACY_CATEGORIES.find((c) => c.id === id)?.icon ?? (own.some((c) => c.id === id) ? 'tag' : undefined)
}

/** Image for a built-in category, when it has a supplied illustration. */
export function categoryImage(id: string | undefined): string | undefined {
  return id && CATEGORIES.some((c) => c.id === id) ? `/category-icons/${id}.svg` : undefined
}

/** Transparent illustration for category capsules. */
export function categoryStampImage(id: string | undefined): string | undefined {
  return id && CATEGORIES.some((c) => c.id === id) ? `/icons/stamps/${id}-stamp.svg` : undefined
}

/** Categories ordered by how often the student used them; ties keep the default order. */
export function byMostUsed(transactions: Transaction[]): Category[] {
  const uses = new Map<string, number>()
  for (const tx of transactions) {
    if (tx.kind === 'expense' && tx.categoryId) uses.set(tx.categoryId, (uses.get(tx.categoryId) ?? 0) + 1)
  }
  return pickableCategories().sort((a, b) => (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0))
}

/** Spending wallet of the student's latest expense, so it's the default next time. Removed wallets are skipped. */
export function lastUsedWalletId(transactions: Transaction[], wallets: Wallet[]): string {
  const usable = wallets.filter((w) => w.type === 'spending' && !w.archived).map((w) => w.id)
  return transactions.findLast((t) => t.kind === 'expense' && usable.includes(t.walletId))?.walletId ?? usable[0] ?? 'cash'
}
