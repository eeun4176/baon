/*
 * summary.test.ts · Home's "Today's entries": the day's money out and in. Run: npm test
 */
import { describe, expect, it } from 'vitest'
import type { Transaction } from '../ledger/ledger.ts'
import { dayTotals } from './summary.ts'

const today = '2026-11-16'

describe('day totals', () => {
  /** An entry of this kind today, unless given another time. */
  const entry = (kind: Transaction['kind'], amountCentavos: number, occurredAt = `${today}T12:00:00+08:00`): Transaction =>
    ({ id: `${kind}-${amountCentavos}`, kind, amountCentavos, walletId: 'cash', occurredAt })

  it('money out: expense, repay, lend, adjust-down; money in: income, refund, borrow, collect, adjust-up', () => {
    const out = [entry('expense', 1), entry('repay', 20), entry('lend', 300), entry('adjust-down', 4000)]
    const into = [entry('income', 5), entry('refund', 60), entry('borrow', 700), entry('collect', 8000), entry('adjust-up', 90000)]
    expect(dayTotals([...out, ...into], today)).toEqual({ out: 4321, in: 98765 })
  })

  it('moving money between the student’s own wallets is neither', () => {
    expect(dayTotals([entry('transfer', 100), entry('save', 200), entry('withdraw', 300)], today)).toEqual({ out: 0, in: 0 })
    expect(dayTotals([], today)).toEqual({ out: 0, in: 0 })
  })

  it('the day is cut at midnight in Manila, whatever time zone the entry was saved in', () => {
    const at = (time: string) => dayTotals([entry('expense', 100, time)], today).out
    expect(at('2026-11-15T16:00:00Z')).toBe(100) // 12:00 AM on the 16th
    expect(at('2026-11-15T15:59:59Z')).toBe(0)
    expect(at('2026-11-16T15:59:59Z')).toBe(100) // 11:59 PM on the 16th
    expect(at('2026-11-16T16:00:00Z')).toBe(0)
  })
})
