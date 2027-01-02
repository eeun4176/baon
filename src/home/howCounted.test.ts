/*
 * howCounted.test.ts · The sums and the days left behind Home's "How it's counted" pop-up, and its "Spent per day" bars,
 * run on the real safeToSpend() so the pop-up and the Today card can't disagree. Run: npm test
 */
import { describe, expect, it } from 'vitest'
import type { Allowance } from '../budget/allowance.ts'
import { addDays } from '../budget/days.ts'
import { budgetDayList, safeToSpend, spentOn } from '../budget/safeToSpend.ts'
import type { Transaction } from '../ledger/ledger.ts'
import { owedTotal } from '../ledger/utang.ts'
import { budgetSpending, setAsideTotal, type SchoolExpense } from '../plan/school.ts'
import type { DaySnapshot } from '../streak/streak.ts'
import { countToday, dayBar, dayBudgets, daysLeft, fit, heldList } from './howCounted.ts'

const THU = '2026-11-12', FRI = '2026-11-13', SAT = '2026-11-14', SUN = '2026-11-15', TUE = '2026-11-17'
const MON_TO_FRI = [1, 2, 3, 4, 5]

/** Pesos → centavos. */
const c = (pesos: number) => Math.round(pesos * 100)

/** An entry on a Manila day. */
const tx = (id: string, kind: Transaction['kind'], pesos: number, extra: Partial<Transaction> = {}, day = THU): Transaction =>
  ({ id, kind, amountCentavos: c(pesos), walletId: 'cash', occurredAt: `${day}T08:00:00+08:00`, ...extra })

interface Case { wallets: number; held?: number; spent?: number; today?: string; next?: string; classDays?: number[] }

/** Today's numbers in pesos: `wallets` = money left now, `spent` = already spent today (below 0 = a refund). Thursday, 5 days left. */
function today({ wallets, held = 0, spent = 0, today = THU, next = TUE, classDays }: Case) {
  const allowance: Allowance = { amountCentavos: c(1500), frequency: 'weekly', nextDate: next, countClassDays: !!classDays, classWeekdays: classDays ?? [] }
  const r = safeToSpend({
    wallets: [{ id: 'cash', name: 'Cash', type: 'spending', openingCentavos: c(wallets + spent), archived: false }],
    transactions: spent ? [tx('today', spent > 0 ? 'expense' : 'refund', Math.abs(spent), {}, today)] : [],
    allowance,
    setAsideCentavos: c(held),
    now: new Date(`${today}T12:00:00+08:00`),
  })
  return { r, count: countToday(r, budgetDayList(today, allowance)) }
}

describe('countToday', () => {
  it.each<[string, Case, number[]]>([
    //                                                                                                        ready, per day, left, next days
    ['design: normal', { wallets: 2715, held: 1671.42, spent: 100 }, [1043.58, 228, 128, 228]],
    ['design: last class day, nothing held', { wallets: 80.08, spent: 80, today: FRI, next: SUN, classDays: MON_TO_FRI }, [80.08, 160, 80, 0]],
    ['design: over today', { wallets: 2595, held: 1671.42, spent: 250 }, [923.58, 234, -16, 230]],
    ['day off with spending', { wallets: 500, spent: 50, today: SAT, classDays: MON_TO_FRI }, [500, 0, -50, 500]],
    ['day off, no budget day left', { wallets: 100, today: SAT, next: SUN, classDays: MON_TO_FRI }, [100, 0, 0, 0]],
    ['more held back than there is', { wallets: 100, held: 300, spent: 30 }, [0, 0, -30, 0]],
    ['a refund today', { wallets: 550, spent: -50 }, [550, 100, 150, 100]],
    ['₱12,500.75', { wallets: 12500.75 }, [12500.75, 2500, 2500, 2500]],
  ])('%s', (_, input, [ready, perDay, left, nextDays]) => {
    const { r, count } = today(input)
    expect(count).toEqual({ ready: c(ready), perDay: c(perDay), left: c(left), nextDays: c(nextDays) })
    expect([count.perDay, count.left]).toEqual([r.dailyBudget, r.leftToday]) // the Today card's own numbers
  })
})

describe('daysLeft', () => {
  /** The row of days as text: "12 (13) 14", where (13) has no class. */
  function row(today: string, nextDate: string, classWeekdays?: number[], breaks?: Allowance['breaks']): string {
    const days = daysLeft(today, { amountCentavos: 0, frequency: 'weekly', nextDate, countClassDays: !!classWeekdays, classWeekdays: classWeekdays ?? [], breaks })
    expect(days.map((d) => d.day)).toEqual(days.map((_, i) => addDays(today, i))) // from today on, no gaps
    return days.map(({ day, hasClass }) => (hasClass ? day.slice(8) : `(${day.slice(8)})`)).join(' ')
  }

  it.each<[string, string, string, string, number[]?, Allowance['breaks']?]>([
    // today, next allowance, the days
    ['the allowance tomorrow', '2026-11-12', '2026-11-13', '12'],
    ['fewer than 5 days left', '2026-11-12', '2026-11-16', '12 13 14 15'],
    ['exactly 5 days left', '2026-11-12', '2026-11-17', '12 13 14 15 16'],
    ['a long allowance: still 5', '2026-11-12', '2026-12-12', '12 13 14 15 16'],
    ['class days only, today off', '2026-11-14', '2026-11-21', '(14) (15) 16 17 18', MON_TO_FRI],
    ['a "No classes" break counts every day', '2026-11-12', '2026-11-17', '12 (13) 14 15 (16)', [4], [{ from: '2026-11-14', to: '2026-11-15' }]],
    ['across two months', '2026-11-29', '2026-12-02', '29 30 01'],
    ['across two years', '2026-12-30', '2027-01-03', '30 31 01 02'],
  ])('%s', (_, today, nextDate, expected, classWeekdays, breaks) => {
    expect(row(today, nextDate, classWeekdays, breaks)).toBe(expected)
  })

  it('moves forward a day at a time, then gets shorter near the allowance', () => {
    expect(['12', '13', '14', '15', '16', '17', '18'].map((day) => row(`2026-11-${day}`, '2026-11-19')))
      .toEqual(['12 13 14 15 16', '13 14 15 16 17', '14 15 16 17 18', '15 16 17 18', '16 17 18', '17 18', '18'])
  })
})

describe('heldList', () => {
  /** A "set aside" school item. */
  const item = (title: string, pesos: number, dueDate: string, status: SchoolExpense['status'] = 'setAside'): SchoolExpense =>
    ({ id: title, title, template: 'other', estimatedCentavos: c(pesos), dueDate, status })
  const load = item('Load promo', 99, '2026-11-13'), thesis = item('Thesis printing', 150, '2026-11-14')
  const org = item('Org fee', 600, '2026-11-18'), trip = item('Field trip', 822.42, '2026-11-20')
  const mia = tx('mia', 'borrow', 200, { person: 'Mia', dueDate: '2026-11-16' }), carlo = tx('carlo', 'borrow', 80, { person: 'Carlo' })

  it.each<[string, SchoolExpense[], Transaction[], number, [string, number][]]>([
    ['nothing held', [], [], 0, []],
    ['nearest due date first', [org, load], [mia], 0, [['Load promo', 99], ['Utang · Mia', 200], ['Org fee', 600]]],
    ['no due date after the dated ones, For later last', [org], [carlo], 70, [['Org fee', 600], ['Utang · Carlo', 80], ['For later', 70]]],
    ['design: more than 3', [trip, org, thesis, load], [], 0, [['Load promo', 99], ['Thesis printing', 150], ['Other plans', 1422.42]]],
    ['For later counts as a line', [trip, thesis], [mia], 70, [['Thesis printing', 150], ['Utang · Mia', 200], ['Other plans', 892.42]]],
    ['only what is still held: not paid, only planned, paid back or lent', [load, thesis, item('PE uniform', 450, '2026-11-13', 'planned')],
      [mia, carlo, tx('pay', 'expense', 99, { linkedId: load.id }), tx('part', 'repay', 50, { linkedId: 'mia' }), tx('all', 'repay', 80, { linkedId: 'carlo' }), tx('lent', 'lend', 40, { person: 'Ben' })],
      0, [['Thesis printing', 150], ['Utang · Mia', 150]]],
    ['the saved part of a partly saved item', [org, { ...item('PE uniform', 450, '2026-11-13', 'planned'), savedCentavos: c(100) }], [], 0, [['PE uniform', 100], ['Org fee', 600]]],
    ['a partly saved item that was paid is no longer held', [org, { ...item('PE uniform', 450, '2026-11-13', 'planned'), savedCentavos: c(100) }],
      [tx('pay', 'expense', 450, { linkedId: 'PE uniform' })], 0, [['Org fee', 600]]],
  ])('%s, and the lines add up to what is held back', (_, school, txs, forLater, lines) => {
    const list = heldList(school, txs, c(forLater))
    expect(list).toEqual(lines.map(([name, pesos]) => ({ name, amount: c(pesos) })))
    expect(list.reduce((sum, line) => sum + line.amount, 0)).toBe(setAsideTotal(school, txs) + owedTotal(txs) + c(forLater))
  })
})

describe('dayBar', () => {
  it.each([
    ['half the budget', { spent: 11400 }, 22800, 0, 50],
    ['exactly on budget is not over', { spent: 22800 }, 22800, 0, 100],
    ['one centavo over', { spent: 22801 }, 22800, 1, 100],
    ['its own budget beats today’s', { spent: 10000, budget: 5000 }, 22800, 5000, 100],
    ['₱12,500.75', { spent: 1250075 }, 150000, 1100075, 100],
    ['no budget, nothing spent', { spent: 0, budget: 0 }, 22800, 0, 0],
    ['no budget, something spent', { spent: 100, budget: 0 }, 22800, 100, 100],
    ['only the part that was not set aside', { spent: 30000, counted: 5000, budget: 10000 }, 22800, 0, 50],
    ['all of it was set aside, on a day without budget', { spent: 30000, counted: 0, budget: 0 }, 22800, 0, 0],
  ])('%s', (_, day, dailyBudget, overBy, height) => {
    expect(dayBar(day, dailyBudget)).toEqual({ overBy, height })
  })
})

describe('dayBudgets', () => {
  const snap = (date: string, pesos: number, isClassDay = true): DaySnapshot => ({ date, dailyBudgetCentavos: c(pesos), isClassDay })

  it('each day is measured against its own budget; a day without one is never over', () => {
    const { r } = today({ wallets: 900, spent: 100 }) // ₱200 a day
    const rows: [string, number, number, boolean, number][] = [
      // day, spent, its budget, planned, over by
      ['2026-11-07', 500, 500, false, 0], // day off
      ['2026-11-08', 300, 300, false, 0], // no saved budget
      ['2026-11-09', 50, 200, false, 0], // no saved budget, little spent: today's budget
      ['2026-11-10', 150, 120, true, 30],
      ['2026-11-11', 40, 0, true, 40], // a class day with nothing left to spend
      [THU, 100, 200, true, 0], // live, not the older saved ₱90
    ]
    const result = dayBudgets(rows.map(([day, spent]) => ({ day, spent: c(spent) })), [snap('2026-11-07', 0, false), snap('2026-11-10', 120), snap('2026-11-11', 0), snap(THU, 90)], r, r.dailyBudget)
    expect(result).toEqual(rows.map(([day, spent, budget, planned]) => ({ day, spent: c(spent), budget: c(budget), planned })))
    expect(result.map((d) => dayBar(d, r.dailyBudget).overBy)).toEqual(rows.map((row) => c(row[4])))
  })

  it('keeps the real amount beside the counted one, with and without a budget of its own', () => {
    const { r } = today({ wallets: 900, spent: 100 })
    expect(dayBudgets([{ day: '2026-11-08', spent: c(500), counted: c(50) }, { day: '2026-11-10', spent: c(300), counted: 0 }], [snap('2026-11-10', 120)], r, r.dailyBudget)).toEqual([
      { day: '2026-11-08', spent: c(500), counted: c(50), budget: c(200), planned: false },
      { day: '2026-11-10', spent: c(300), counted: 0, budget: c(120), planned: true },
    ])
  })

  it('today without class is not planned', () => {
    const { r, count } = today({ wallets: 500, spent: 50, today: SAT, classDays: MON_TO_FRI })
    expect(dayBudgets([{ day: SAT, spent: c(50) }], [snap(SAT, 0, false)], r, count.nextDays)).toEqual([{ day: SAT, spent: c(50), budget: c(500), planned: false }])
  })
})

it('paying a set-aside item today: same budget, and today’s bar is not over', () => {
  // ₱1,300 cash with ₱300 set aside is ₱200 a day for 5 days, before and after paying it.
  const bill: SchoolExpense = { id: 'bill', title: 'Bill', template: 'other', estimatedCentavos: c(300), dueDate: FRI, status: 'setAside' }
  const txs = [tx('pay', 'expense', 300, { linkedId: 'bill' })], spending = budgetSpending(txs, [bill])
  const allowance: Allowance = { amountCentavos: c(1500), frequency: 'weekly', nextDate: TUE, countClassDays: false, classWeekdays: [] }
  const r = safeToSpend({
    wallets: [{ id: 'cash', name: 'Cash', type: 'spending', openingCentavos: c(1300), archived: false }],
    transactions: txs, budgetTransactions: spending, allowance, setAsideCentavos: setAsideTotal([bill], txs), now: new Date(`${THU}T12:00:00+08:00`),
  })
  expect(countToday(r, budgetDayList(THU, allowance))).toEqual({ ready: c(1000), perDay: c(200), left: c(200), nextDays: c(200) })
  const [day] = dayBudgets([{ day: THU, spent: spentOn(THU, spending) }], [], r, r.dailyBudget)
  expect(dayBar(day, r.dailyBudget)).toEqual({ overBy: 0, height: 0 })
})

it('fit: the text’s width in em', () => {
  for (const [text, em] of [['₱0', 1.31], ['₱12,500.75', 5.44], ['ab', 1.12]] as const) expect(Number(fit(text))).toBeCloseTo(em, 2)
})
