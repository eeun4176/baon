/*
 * safeToSpend.test.ts · Scenario table for the safe-to-spend engine
 * (each checked against a hand calculation; 20+ scenarios).
 * Base data is the design's sample student, Jasmine:
 *   Cash ₱650 + GCash ₱400 = ₱1,050, ₱330 set aside → ₱720 ready to spend,
 *   weekly ₱1,500 allowance next Sunday Nov 15, class days Mon–Sat.
 * Paying planned items has its own data: one ₱300 bill, every day counts.
 * Run: npm test
 */
import { describe, expect, it } from 'vitest'
import type { Transaction, Wallet } from '../ledger/ledger.ts'
import { budgetSpending, copyToAdd, setAsideTotal, type SchoolExpense } from '../plan/school.ts'
import type { Allowance } from './allowance.ts'
import { safeToSpend } from './safeToSpend.ts'

const wallets: Wallet[] = [
  { id: 'cash', name: 'Cash', type: 'spending', openingCentavos: 65000, archived: false },
  { id: 'gcash', name: 'GCash', type: 'spending', openingCentavos: 40000, archived: false },
  { id: 'savings', name: 'Savings', type: 'savings', openingCentavos: 0, archived: false },
]
const weekly: Allowance = {
  amountCentavos: 150000,
  frequency: 'weekly',
  nextDate: '2026-11-15', // Sunday
  countClassDays: true,
  classWeekdays: [1, 2, 3, 4, 5, 6], // Mon–Sat
}

/** A Manila-time instant, e.g. at('2026-11-10', '08:00'). */
const at = (day: string, time = '08:00') => new Date(`${day}T${time}:00+08:00`)

let n = 0
/** Builds a transaction at a Manila day/time. */
function tx(kind: Transaction['kind'], pesos: number, day: string, extra: Partial<Transaction> = {}): Transaction {
  return {
    id: `t${++n}`, kind, amountCentavos: pesos * 100, walletId: 'cash',
    occurredAt: `${day}T12:00:00+08:00`, ...extra,
  }
}

/** Runs the engine with Jasmine's defaults, overriding only what a scenario changes. */
function run(o: { now: Date; txs?: Transaction[]; allowance?: Partial<Allowance>; setAside?: number }) {
  return safeToSpend({
    wallets,
    transactions: o.txs ?? [],
    allowance: { ...weekly, ...o.allowance },
    setAsideCentavos: o.setAside ?? 33000,
    now: o.now,
  })
}

describe('safe-to-spend: design and plan numbers', () => {
  it('1. Mon Nov 9: ₱720 ÷ 6 class days = ₱120 (worked example)', () => {
    const r = run({ now: at('2026-11-09') })
    expect([r.readyToSpend, r.budgetDays, r.dailyBudget]).toEqual([72000, 6, 12000])
  })

  it('2. Tue Nov 10: ₱720 ÷ 5 = ₱144 (design: Home)', () => {
    expect(run({ now: at('2026-11-10') }).dailyBudget).toBe(14400)
  })

  it('3. Wed Nov 11: ₱720 ÷ 4 = ₱180 (design: How it\'s counted)', () => {
    const r = run({ now: at('2026-11-11') })
    expect([r.inWallets, r.setAside, r.readyToSpend, r.budgetDays, r.dailyBudget]).toEqual([105000, 33000, 72000, 4, 18000])
  })

  it('4. Wed overspend: ₱210 spent of ₱180 → "₱30 over" (design: Over today)', () => {
    const r = run({ now: at('2026-11-11', '19:40'), txs: [tx('expense', 210, '2026-11-11')] })
    expect([r.dailyBudget, r.leftToday]).toEqual([18000, -3000])
  })

  it('5. …and Thursday adjusts: ₱510 ÷ 3 = ₱170 (design: "Tomorrow you can spend ₱170")', () => {
    expect(run({ now: at('2026-11-12'), txs: [tx('expense', 210, '2026-11-11')] }).dailyBudget).toBe(17000)
  })
})

describe('safe-to-spend: everyday cases', () => {
  it('6. Sat Nov 14 (last class day): everything left is for today', () => {
    expect(run({ now: at('2026-11-14') }).dailyBudget).toBe(72000)
  })

  it('6b. "Not yet" on allowance day: what\'s left is split until the day it\'s expected', () => {
    const waiting = (days: string) => run({ now: at('2026-11-15'), allowance: { countClassDays: false, nextDate: days, lateFrom: '2026-11-15' } })
    expect(waiting('2026-11-16').dailyBudget).toBe(72000) // tomorrow: all ₱720 today
    expect(waiting('2026-11-18').dailyBudget).toBe(24000) // in 3 days: ₱720 ÷ 3
    expect(waiting('2026-11-22').dailyBudget).toBe(10200) // in a week: ₱720 ÷ 7, rounded down to whole pesos
    expect(waiting('2026-11-18').allowanceDue).toBe(false) // asks again on the 18th, not today
  })

  it('7. logging an expense lowers "left for today", not today\'s budget', () => {
    const r = run({ now: at('2026-11-10'), txs: [tx('expense', 15, '2026-11-10')] })
    expect([r.dailyBudget, r.spentToday, r.leftToday]).toEqual([14400, 1500, 12900])
  })

  it('8. yesterday\'s spending lowers today\'s budget', () => {
    // ₱720 − ₱160 = ₱560 ÷ 5 = ₱112
    expect(run({ now: at('2026-11-10'), txs: [tx('expense', 160, '2026-11-09')] }).dailyBudget).toBe(11200)
  })

  it('9. a refund today counts as less spending today', () => {
    const r = run({ now: at('2026-11-10'), txs: [tx('expense', 80, '2026-11-10'), tx('refund', 30, '2026-11-10', { linkedId: 't0' })] })
    expect([r.spentToday, r.leftToday]).toEqual([5000, 9400])
  })

  it('10. a transfer Cash → GCash changes nothing', () => {
    const r = run({ now: at('2026-11-10'), txs: [tx('transfer', 200, '2026-11-10', { toWalletId: 'gcash' })] })
    expect([r.inWallets, r.dailyBudget, r.spentToday]).toEqual([105000, 14400, 0])
  })

  it('11. moving ₱100 to savings lowers today\'s budget, but is not spending', () => {
    // (₱720 − ₱100) ÷ 5 = ₱124
    const r = run({ now: at('2026-11-10'), txs: [tx('save', 100, '2026-11-10', { toWalletId: 'savings' })] })
    expect([r.dailyBudget, r.spentToday]).toEqual([12400, 0])
  })

  it('12. rounds DOWN to whole pesos (₱720 ÷ 7 = ₱102.85 → ₱102)', () => {
    const r = run({ now: at('2026-11-08'), allowance: { countClassDays: false } })
    expect([r.budgetDays, r.dailyBudget]).toEqual([7, 10200])
  })

  it('13. class-days mode off counts every day until the allowance', () => {
    expect(run({ now: at('2026-11-10'), allowance: { countClassDays: false } }).budgetDays).toBe(5)
  })
})

describe('safe-to-spend: edge cases', () => {
  it('14. Sunday is not a class day → ₱0 planned, but spending is still allowed', () => {
    const r = run({ now: at('2026-11-08'), txs: [tx('expense', 50, '2026-11-08')] })
    expect([r.isClassDay, r.dailyBudget, r.leftToday, r.budgetDays]).toEqual([false, 0, -5000, 6])
  })

  it('15. spending on a non-class day lowers the next class day\'s budget', () => {
    // (₱720 − ₱60) ÷ 6 = ₱110
    expect(run({ now: at('2026-11-09'), txs: [tx('expense', 60, '2026-11-08')] }).dailyBudget).toBe(11000)
  })

  it('16. allowance day: asks "Did your baon arrive?"', () => {
    const r = run({ now: at('2026-11-15') })
    expect([r.allowanceDue, r.budgetDays]).toEqual([true, 1])
  })

  it('17. allowance date passed and not answered yet: still asks, budget days = 1', () => {
    const r = run({ now: at('2026-11-17'), allowance: { countClassDays: false } })
    expect([r.allowanceDue, r.budgetDays, r.dailyBudget]).toEqual([true, 1, 72000])
  })

  it('18. allowance arrives → next week: (₱720 + ₱1,500) ÷ 6 = ₱370', () => {
    const r = run({
      now: at('2026-11-16'),
      txs: [tx('income', 1500, '2026-11-15')],
      allowance: { nextDate: '2026-11-22' },
    })
    expect([r.allowanceDue, r.budgetDays, r.dailyBudget]).toEqual([false, 6, 37000])
  })

  it('19. allowance arriving mid-day updates today\'s budget right away', () => {
    // Late allowance on Tue; next date already moved to Nov 22. Tue–Sat + Mon–Sat = 11 class days.
    const r = run({
      now: at('2026-11-10', '15:00'),
      txs: [tx('income', 1500, '2026-11-10')],
      allowance: { nextDate: '2026-11-22' },
    })
    expect([r.readyToSpend, r.budgetDays, r.dailyBudget]).toEqual([222000, 11, 20100])
  })

  it('20. set-asides bigger than money: warns and never shows a positive budget', () => {
    const r = run({ now: at('2026-11-10'), setAside: 120000 })
    expect([r.holdsExceedMoney, r.overspent, r.readyToSpend, r.dailyBudget]).toEqual([true, false, -15000, 0])
  })

  it('21. no money at all → ₱0, not an error', () => {
    const r = run({ now: at('2026-11-10'), setAside: 0, txs: [tx('expense', 1050, '2026-11-09')] })
    expect([r.inWallets, r.dailyBudget]).toEqual([0, 0])
  })

  it('22. irregular allowance uses the "Make it last until" date', () => {
    // Tue Nov 10 → last until Fri Nov 20, every day counts: 10 days → ₱72
    const r = run({ now: at('2026-11-10'), allowance: { frequency: 'irregular', nextDate: '2026-11-20', countClassDays: false } })
    expect([r.budgetDays, r.dailyBudget]).toEqual([10, 7200])
  })

  it('23. no class days left before the allowance → minimum 1 day, ₱0 today', () => {
    const r = run({ now: at('2026-11-14'), allowance: { classWeekdays: [1, 2, 3, 4, 5] } }) // Saturday, Mon–Fri classes
    expect([r.isClassDay, r.budgetDays, r.dailyBudget]).toEqual([false, 1, 0])
  })

  it('24. uses Manila midnight, not the phone\'s time zone (00:30 Manila = 16:30 UTC)', () => {
    const r = run({ now: new Date('2026-11-10T16:30:00Z') }) // Wed 00:30 in Manila
    expect([r.today, r.dailyBudget]).toEqual(['2026-11-11', 18000])
  })

  it('25. an expense at 11:30 PM belongs to that day, not the next', () => {
    const late = { ...tx('expense', 100, '2026-11-10'), occurredAt: '2026-11-10T23:30:00+08:00' }
    expect(run({ now: at('2026-11-11'), txs: [late] }).spentToday).toBe(0)
    expect(run({ now: at('2026-11-10', '23:45'), txs: [late] }).spentToday).toBe(10000)
  })

  it('26. a no-classes break counts every day, so a break Saturday gets a budget', () => {
    const allowance = { classWeekdays: [1, 2, 3, 4, 5], breaks: [{ from: '2026-11-13', to: '2026-11-14' }] }
    const wed = run({ now: at('2026-11-11'), allowance }) // We Th Fr + break Sa
    expect([wed.budgetDays, wed.dailyBudget]).toEqual([4, 18000])
    expect(run({ now: at('2026-11-14'), allowance }).isClassDay).toBe(true)
  })
})

describe('safe-to-spend: overspending, utang and money for later', () => {
  it('27. spent more than the wallets hold → "overspent", not the set-aside warning', () => {
    const r = run({ now: at('2026-11-10'), setAside: 0, txs: [tx('expense', 1100, '2026-11-09')] })
    expect([r.inWallets, r.overspent, r.holdsExceedMoney, r.dailyBudget]).toEqual([-5000, true, false, 0])
  })

  it('28. borrowed ₱200: in the wallet but held back, so the budget doesn\'t grow', () => {
    const borrow = tx('borrow', 200, '2026-11-10', { person: 'Mia' })
    const r = run({ now: at('2026-11-10'), txs: [borrow] })
    expect([r.inWallets, r.owed, r.readyToSpend, r.dailyBudget]).toEqual([125000, 20000, 72000, 14400])
  })

  it('29. paying back ₱50 of ₱200 releases ₱50 of the hold; paying the rest clears it', () => {
    const borrow = tx('borrow', 200, '2026-11-10', { person: 'Mia' })
    const part = tx('repay', 50, '2026-11-10', { person: 'Mia', linkedId: borrow.id })
    const half = run({ now: at('2026-11-10'), txs: [borrow, part] })
    expect([half.owed, half.readyToSpend]).toEqual([15000, 72000])
    const rest = tx('repay', 150, '2026-11-10', { person: 'Mia', linkedId: borrow.id })
    expect(run({ now: at('2026-11-10'), txs: [borrow, part, rest] }).owed).toBe(0)
  })

  it('30. lent ₱100: leaves the wallet and isn\'t spending; getting it back restores it', () => {
    const lend = tx('lend', 100, '2026-11-10', { person: 'Carlo' })
    const out = run({ now: at('2026-11-10'), txs: [lend] })
    expect([out.readyToSpend, out.spentToday]).toEqual([62000, 0])
    const back = tx('collect', 100, '2026-11-10', { person: 'Carlo', linkedId: lend.id })
    expect(run({ now: at('2026-11-10'), txs: [lend, back] }).readyToSpend).toBe(72000)
  })

  it('31. ₱3,000 scholarship lasting until Dec 14: only this week\'s share is spendable now', () => {
    // Tue Nov 10 → Dec 14 is 35 days; Nov 15 (next allowance) → Dec 14 is 30 of them: ₱3,000 × 30/35 held.
    const stipend = tx('income', 3000, '2026-11-10', { source: 'scholarship', spreadUntil: '2026-12-14' })
    const r = run({ now: at('2026-11-10'), txs: [stipend] })
    expect([r.forLater, r.readyToSpend]).toEqual([257142, 72000 + 300000 - 257142])
  })

  it('32. the hold shrinks as allowance periods pass, and is gone after the date', () => {
    const stipend = tx('income', 3000, '2026-11-10', { source: 'scholarship', spreadUntil: '2026-12-14' })
    const later = run({ now: at('2026-11-16'), txs: [stipend], allowance: { nextDate: '2026-11-22' } })
    expect(later.forLater).toBe(197142) // Nov 22 → Dec 14 = 23 of 35 days
    expect(run({ now: at('2026-12-15'), txs: [stipend], allowance: { nextDate: '2026-12-20' } }).forLater).toBe(0)
  })
})

describe('safe-to-spend: paying something from Plan', () => {
  const TUE = '2026-11-10' // every day counts until Sunday Nov 15: 5 days

  /** A ₱300 bill with `saved` pesos set aside. */
  const bill = (saved: number): SchoolExpense =>
    ({ id: 'bill', title: 'Bill', template: 'other', estimatedCentavos: 30000, dueDate: '2026-11-12', status: saved === 300 ? 'setAside' : 'planned', ...(saved > 0 && saved < 300 ? { savedCentavos: saved * 100 } : {}) })

  /** The numbers Home shows, with `cash` pesos to start with. */
  const home = (cash: number, items: SchoolExpense[], txs: Transaction[], allowance: Partial<Allowance> = {}, day = TUE) => safeToSpend({
    wallets: [{ ...wallets[0], openingCentavos: cash * 100 }],
    transactions: txs,
    budgetTransactions: budgetSpending(txs, items),
    allowance: { ...weekly, countClassDays: false, ...allowance },
    setAsideCentavos: setAsideTotal(items, txs),
    now: at(day),
  })
  const payBill = (pesos: number, day = TUE) => tx('expense', pesos, day, { linkedId: 'bill' })

  it.each([
    // ₱1,300 cash. Set aside, paid, budget before → [ready, budget, spent today, left today] after
    ['33. all set aside: nothing changes today', 300, 300, 200, [1000, 200, 0, 200]],
    ['34. ₱100 of it set aside: the other ₱200 is today’s spending', 100, 300, 240, [1000, 240, 200, 40]],
    ['35. nothing set aside: all of it is today’s spending', 0, 300, 260, [1000, 260, 300, -40]],
    ['36. cheaper than planned: the rest is free again', 300, 250, 200, [1050, 210, 0, 210]],
    ['37. more than planned: only the extra is today’s spending', 300, 350, 200, [950, 200, 50, 150]],
    ['38. partly set aside and cheaper than that part', 100, 80, 240, [1220, 244, 0, 244]],
  ] as const)('%s', (_, saved, paid, budgetBefore, numbers) => {
    const items = [bill(saved)], after = home(1300, items, [payBill(paid)])
    expect(home(1300, items, []).dailyBudget).toBe(budgetBefore * 100)
    expect([after.readyToSpend, after.dailyBudget, after.spentToday, after.leftToday]).toEqual(numbers.map((pesos) => pesos * 100))
    expect(after.inWallets).toBe(130000 - paid * 100) // the wallet always loses the real amount
  })

  it('39. a monthly bill after ₱80 of spending: same budget before and after paying it, with its next copy added', () => {
    // ₱920 left in the wallet − ₱300 set aside = ₱620; + today's ₱80 = ₱700 ÷ 7 days = ₱100, ₱20 left
    const SUN = '2026-11-08', monthly = { ...bill(300), repeat: 'monthly' as const }, lunch = tx('expense', 80, SUN)
    const before = home(1000, [monthly], [lunch], {}, SUN)
    const after = home(1000, [monthly, copyToAdd(monthly, [monthly])!], [lunch, payBill(300, SUN)], {}, SUN)
    expect([before.inWallets, before.budgetDays, before.dailyBudget, before.leftToday]).toEqual([92000, 7, 10000, 2000])
    expect([after.inWallets, after.setAside, after.dailyBudget, after.spentToday, after.leftToday]).toEqual([62000, 0, 10000, 8000, 2000])
  })

  it('40. on a day with no class it is not "spent on a day off"', () => {
    const r = home(1300, [bill(300)], [payBill(300)], { countClassDays: true, classWeekdays: [3, 4, 5] }) // We Th Fr
    expect([r.isClassDay, r.dailyBudget, r.spentToday, r.leftToday]).toEqual([false, 0, 0, 0])
  })

  it('41. without budgetTransactions every expense counts in full, as before', () => {
    const r = safeToSpend({ wallets: [{ ...wallets[0], openingCentavos: 130000 }], transactions: [payBill(300)], allowance: { ...weekly, countClassDays: false }, setAsideCentavos: 0, now: at(TUE) })
    expect([r.dailyBudget, r.spentToday, r.leftToday]).toEqual([26000, 30000, -4000])
  })
})
