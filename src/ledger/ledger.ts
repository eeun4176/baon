/*
 * ledger.ts · Wallets, transactions and balances.
 *
 * Balances are never stored: each wallet's balance is its opening balance plus
 * the effect of every transaction. That way an expense lowers a balance exactly
 * once, and editing/deleting a transaction can't leave a stale total behind.
 *
 * Effects on balances:
 *   expense   wallet −amount          (counts as spending)
 *   refund    wallet +amount          (linked to the expense it reduces)
 *   income    wallet +amount          (money in: allowance, scholarship, salary… see `source`)
 *   transfer  from −, to +            (Cash ↔ GCash; total unchanged)
 *   save      spending −, savings +   (shown as "Saved", not spending)
 *   withdraw  savings −, spending +
 *   borrow    wallet +amount          (utang: money that isn't yours, held back until paid back)
 *   repay     wallet −amount          (paying utang back; not spending)
 *   lend      wallet −amount          (a friend owes you; not spending)
 *   collect   wallet +amount          (the friend paid you back)
 *   adjust-up    wallet +amount     ("Match my balance": bank interest (reason: interest), or money never logged)
 *   adjust-down  wallet −amount     ("Match my balance": bank fees, tax, or spending never logged)
 * repay/collect point to their borrow/lend entry (linkedId); see utang.ts.
 * Adjustments are neither spending nor income: they only make Baon's balance match the real one.
 */
// zod/mini: same checks as full Zod at ~6 KB instead of ~30+ KB (plan C4: small bundle).
// Rules are written as .check(...) instead of chained methods.
import * as z from 'zod/mini'
import { manilaDate } from '../budget/days.ts'
import { tr } from '../i18n/i18n.ts'

/** A non-empty id string. */
const id = () => z.string().check(z.minLength(1))

export const MAX_RATE = 20 // % a year; no student account pays more, so a bigger number is a typo
const TAX = 0.2 // PH final tax on deposit interest (banks and e-wallet savings alike), taken before it's credited

/** Spending wallets count toward safe-to-spend; savings wallets never do. */
export const WalletSchema = z.object({
  id: id(),
  name: z.string().check(z.trim(), z.minLength(1), z.maxLength(40)),
  type: z.enum(['spending', 'savings']),
  openingCentavos: z.int().check(z.minimum(0)), // what the student had when the wallet was added
  interestRate: z.optional(z.number().check(z.positive(), z.maximum(MAX_RATE))), // % a year the student typed: only for the estimate, never the balance
  goalName: z.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(40))), // savings only: what it's for, e.g. "Laptop"
  goalCentavos: z.optional(z.int().check(z.positive(), z.maximum(999_999_999))), // savings only: "Laptop ₱20,000" (Plan → Savings goals)
  goalDate: z.optional(z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))), // savings only: reach it by (optional)
  color: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/i))), // card color the student picked; missing = from the name (ui/brand.ts)
  design: z.optional(z.string().check(z.maxLength(20))), // card design (ui/walletLook.ts); any short text, so one from a newer Baon can't stop the wallets from loading
  group: z.optional(z.enum(['banks', 'ewallets'])), // where Home lists it, asked only when the name isn't a bank or e-wallet Baon knows (ui/brand.ts)
  archived: z.boolean(),
})
export type Wallet = z.infer<typeof WalletSchema>

const DAY = z.string().check(z.regex(/^\d{4}-\d{2}-\d{2}$/))

/** Where money in came from. Only 'allowance' answers "Did your baon arrive?" and starts a limits cycle. */
export const SOURCES = ['allowance', 'scholarship', 'salary', 'gift', 'other'] as const
export type Source = (typeof SOURCES)[number]
export const SOURCE_LABEL: Record<Source, string> = {
  allowance: tr('Allowance'),
  scholarship: tr('Scholarship'),
  salary: tr('Earnings'),
  gift: tr('Gift'),
  other: tr('Other'),
}

export const TransactionSchema = z.object({
  id: id(),
  kind: z.enum(['expense', 'refund', 'income', 'transfer', 'save', 'withdraw', 'borrow', 'repay', 'lend', 'collect', 'adjust-up', 'adjust-down']),
  amountCentavos: z.int().check(z.positive()),
  walletId: id(), // the wallet money leaves (or arrives in, for income/refund/borrow/collect)
  toWalletId: z.optional(id()), // only for transfer/save/withdraw
  categoryId: z.optional(z.string()), // expenses (and refunds) only
  occurredAt: z.iso.datetime({ offset: true }), // when it happened; days are cut in Asia/Manila
  note: z.optional(z.string().check(z.maxLength(200))),
  linkedId: z.optional(z.string()), // refund → expense; paid school expense → plan item; repay/collect → borrow/lend
  source: z.optional(z.enum(SOURCES)), // income only; missing = allowance (entries made before sources existed)
  spreadUntil: z.optional(DAY), // income only (not allowance): "make it last until", see heldForLater()
  person: z.optional(z.string().check(z.trim(), z.minLength(1), z.maxLength(40))), // utang: who
  dueDate: z.optional(DAY), // borrow/lend: when it should be paid back (optional)
  reason: z.optional(z.enum(['interest'])), // adjust-up only: the bank paid interest (missing = money never logged)
})
export type Transaction = z.infer<typeof TransactionSchema>

/** Utang entries: never spending, never income. */
export const UTANG_KINDS = new Set<Transaction['kind']>(['borrow', 'repay', 'lend', 'collect'])

/** "Match my balance" entries: never spending, never income, never a streak log. */
export const ADJUST_KINDS = new Set<Transaction['kind']>(['adjust-up', 'adjust-down'])

/** True for money in that is the allowance (old entries have no source). */
export const isAllowance = (tx: Transaction) => tx.kind === 'income' && (tx.source ?? 'allowance') === 'allowance'

/** Display order everywhere: Cash, then other spending wallets A–Z, then savings. */
export function sortWallets(wallets: Wallet[]): Wallet[] {
  const rank = (w: Wallet) => (w.id === 'cash' ? 0 : w.type === 'spending' ? 1 : 2)
  return [...wallets].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

/** Home and Me wallet order: biggest balance first, savings last (ties keep the order above). */
export function byBalance(wallets: Wallet[], all: Map<string, number>): Wallet[] {
  const isSavings = (w: Wallet) => Number(w.type === 'savings')
  return sortWallets(wallets).sort((a, b) => isSavings(a) - isSavings(b) || (all.get(b.id) ?? 0) - (all.get(a.id) ?? 0))
}

/** The Savings wallet every account starts with: money kept at home, apart from bank savings like MariBank. */
export const SAVINGS_NAME = 'Cash savings'

/**
 * Accounts made before 2026-12-30 named it just "Savings", which reads the same as the Savings label on every
 * savings card. Returns it renamed to "Cash savings" while it still has that old name, else null.
 */
export function renamedOldSavings(wallets: Wallet[]): Wallet | null {
  const old = wallets.find((w) => w.id === 'savings' && w.name === 'Savings')
  const taken = wallets.some((w) => !w.archived && w.name.toLowerCase() === SAVINGS_NAME.toLowerCase())
  return old && !taken ? { ...old, name: SAVINGS_NAME } : null
}

/** Why a wallet can't switch between Spending and Savings, in plain words, or null when it can: switching would break its old moves, its goal or the budget. */
export function typeLock(wallet: Wallet, txs: Transaction[]): string | null {
  if (wallet.id === 'cash') return tr('Cash is always for spending.')
  if (wallet.id === 'savings') return tr('Your first savings wallet stays as Savings.')
  if (wallet.goalCentavos) return tr('It has a savings goal.')
  return txs.some((tx) => tx.walletId === wallet.id || tx.toWalletId === wallet.id) ? tr('It already has entries.') : null
}

/** Kinds that move money between two of the student's own wallets. */
const MOVES = new Set<Transaction['kind']>(['transfer', 'save', 'withdraw'])

/** The kind for a Move between two wallets (Add has one Move tab): the same type on both sides is a transfer, else save or withdraw. */
export function moveKind(from: Wallet | undefined, to: Wallet | undefined): 'transfer' | 'save' | 'withdraw' {
  if (from?.type === to?.type) return 'transfer'
  return to?.type === 'savings' ? 'save' : 'withdraw'
}

/**
 * Checks the rules Zod can't express (they depend on the wallets).
 * Returns a plain-language problem, or null if the transaction is fine.
 */
export function checkTransaction(tx: Transaction, wallets: Wallet[]): string | null {
  const from = wallets.find((w) => w.id === tx.walletId)
  if (!from) return tr('That wallet no longer exists.')

  if ((tx.source || tx.spreadUntil) && tx.kind !== 'income') return tr('Only money in has a source.')
  if (tx.spreadUntil && isAllowance(tx)) return tr('Your allowance already lasts until the next one.')
  if (tx.spreadUntil && tx.spreadUntil < manilaDate(tx.occurredAt)) return tr('Pick a date after the money came in.')
  if ((tx.person || tx.dueDate) && !UTANG_KINDS.has(tx.kind)) return tr('Only utang has a person.')
  if (tx.reason && tx.kind !== 'adjust-up') return tr('Only a balance that went up can be interest.')

  if (UTANG_KINDS.has(tx.kind)) {
    if (from.type !== 'spending') return tr('Use a spending wallet for utang.')
    if (!tx.person) return tr('Who is it with?')
    if (tx.dueDate && (tx.kind === 'repay' || tx.kind === 'collect')) return tr('Only the utang itself has a due date.')
    if ((tx.kind === 'repay' || tx.kind === 'collect') && !tx.linkedId) return tr('A payment must point to its utang.')
  }

  if (!MOVES.has(tx.kind)) {
    if (tx.toWalletId) return tr('Only moves between wallets have a second wallet.')
    if (tx.kind === 'refund' && !tx.linkedId) return tr('A refund must point to the expense it corrects.')
    if (from.type === 'savings' && tx.kind === 'expense') return tr('Move money out of savings before spending it.')
    return null
  }

  const to = wallets.find((w) => w.id === tx.toWalletId)
  if (!to) return tr('Pick where the money goes.')
  if (to.id === from.id) return tr('Pick two different wallets.')
  if (tx.kind === 'transfer' && from.type !== to.type)
    return tr('Pick two spending wallets or two savings wallets.')
  if (tx.kind === 'save' && (from.type !== 'spending' || to.type !== 'savings'))
    return tr('Saving moves money from a spending wallet into savings.')
  if (tx.kind === 'withdraw' && (from.type !== 'savings' || to.type !== 'spending'))
    return tr('Withdrawing moves money from savings into a spending wallet.')
  return null
}

/** Computes every wallet's current balance (in centavos) from its opening balance + transactions. */
export function balances(wallets: Wallet[], txs: Transaction[]): Map<string, number> {
  const result = new Map(wallets.map((w) => [w.id, w.openingCentavos]))
  /** Adds `delta` to a wallet's running balance. */
  const add = (id: string | undefined, delta: number) => {
    if (id !== undefined && result.has(id)) result.set(id, result.get(id)! + delta)
  }

  for (const tx of txs) {
    if (tx.kind === 'expense' || tx.kind === 'repay' || tx.kind === 'lend' || tx.kind === 'adjust-down') add(tx.walletId, -tx.amountCentavos)
    else if (tx.kind === 'income' || tx.kind === 'refund' || tx.kind === 'borrow' || tx.kind === 'collect' || tx.kind === 'adjust-up') add(tx.walletId, tx.amountCentavos)
    else {
      add(tx.walletId, -tx.amountCentavos)
      add(tx.toWalletId, tx.amountCentavos)
    }
  }
  return result
}

/**
 * "Match my balance": the one entry that brings Baon's `balance` to the `real` one (centavos), or null when nothing changed.
 * Never for Cash: money missing there is spending to log. Only money that went up can be interest (ask tooMuchInterest first).
 */
export function balanceFix({ wallet, balance, real, reason, now = new Date() }: { wallet: Pick<Wallet, 'id'>; balance: number; real: number; reason: 'interest' | 'unlogged'; now?: Date }): Transaction | null {
  const diff = real - balance
  if (!diff || wallet.id === 'cash') return null
  return {
    id: crypto.randomUUID(), kind: diff > 0 ? 'adjust-up' : 'adjust-down', amountCentavos: Math.abs(diff), walletId: wallet.id, occurredAt: now.toISOString(),
    ...(diff > 0 && reason === 'interest' ? { reason } : {}),
  }
}

/**
 * About what a balance earns after the 20% tax, in centavos: balance × rate ÷ 100 × 0.8, then ÷ 12 a month, ÷ 365 a day.
 * Only an estimate (banks compound daily and have tiers); it never changes a balance. Real interest comes from Match my balance.
 */
export function interestEstimate(balanceCentavos: number, rate: number | undefined): { year: number; month: number; day: number } {
  const year = rate && balanceCentavos > 0 ? (balanceCentavos * rate * (1 - TAX)) / 100 : 0
  return { year: Math.round(year), month: Math.round(year / 12), day: Math.round(year / 365) }
}

/** True when the interest is more than a whole year's worth on that balance at the rate (5% if not set): likely money that wasn't logged. */
export function tooMuchInterest(interestCentavos: number, balanceCentavos: number, rate: number | undefined): boolean {
  return interestCentavos > interestEstimate(balanceCentavos, rate ?? 5).year
}

/** Interest a wallet really earned in a year (Manila `YYYY`, default this year): its "Match my balance" entries marked Interest. */
export function interestEarned(txs: Transaction[], walletId: string, year = manilaDate().slice(0, 4)): number {
  return txs
    .filter((t) => t.kind === 'adjust-up' && t.reason === 'interest' && t.walletId === walletId && manilaDate(t.occurredAt).startsWith(year))
    .reduce((sum, t) => sum + t.amountCentavos, 0)
}

/** Total money in spending wallets ("In wallets" on the How-it's-counted screen). Savings and removed wallets excluded. */
export function spendingTotal(wallets: Wallet[], txs: Transaction[]): number {
  const all = balances(wallets, txs)
  return wallets.filter((w) => w.type === 'spending' && !w.archived).reduce((sum, w) => sum + all.get(w.id)!, 0)
}
