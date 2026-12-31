/*
 * summary.ts · The day's money out and in, for the pills on Home's "Today's entries". Pure, so it can be tested.
 */
import type { Transaction } from '../ledger/ledger.ts'
import { manilaDate } from '../budget/days.ts'

const OUT = new Set<Transaction['kind']>(['expense', 'repay', 'lend', 'adjust-down'])
const IN = new Set<Transaction['kind']>(['income', 'refund', 'borrow', 'collect', 'adjust-up'])

/** Money that left and came in on one Manila day (centavos). Moves between the student's own wallets are neither. */
export function dayTotals(transactions: Transaction[], today: string): { out: number; in: number } {
  const totals = { out: 0, in: 0 }
  for (const tx of transactions) {
    if (manilaDate(tx.occurredAt) !== today) continue
    if (OUT.has(tx.kind)) totals.out += tx.amountCentavos
    else if (IN.has(tx.kind)) totals.in += tx.amountCentavos
  }
  return totals
}
