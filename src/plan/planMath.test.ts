/*
 * planMath.test.ts · The sums behind the Plan page: what is coming up, what was paid, what is still missing before the
 * next baon, and setting money aside. Run on the real safeToSpend(), so Plan's daily budget can't disagree with Home's.
 * Today is Thursday Nov 12, 2026 and the next baon comes Tuesday Nov 17, so the money covers 5 days. Run: npm test
 */
import { describe, expect, it } from 'vitest'
import { nextBaonDay, type Allowance } from '../budget/allowance.ts'
import { safeToSpend, type SafeToSpend } from '../budget/safeToSpend.ts'
import type { Transaction } from '../ledger/ledger.ts'
import { asideInfo, budgetIf, paidItems, planItems, planTotals, setAsideParts } from './planMath.ts'
import { budgetSpending, setAsideTotal, withSaved, type SchoolExpense } from './school.ts'

const THU = '2026-11-12', SAT = '2026-11-14', NEXT = '2026-11-17'

/** Pesos → centavos. */
const c = (pesos: number) => Math.round(pesos * 100)

/** An unpaid bill or school expense of `pesos` with `saved` pesos set aside for it. */
const plan = (id: string, pesos: number, dueDate: string, saved = 0, extra: Partial<SchoolExpense> = {}): SchoolExpense => ({
  id, title: id, template: 'other', estimatedCentavos: c(pesos), dueDate,
  ...(saved >= pesos ? { status: 'setAside' } : { status: 'planned', ...(saved ? { savedCentavos: c(saved) } : {}) }), ...extra,
})

/** An entry on a Manila day (the day before today unless told otherwise). */
const tx = (id: string, kind: Transaction['kind'], pesos: number, extra: Partial<Transaction> = {}, day = '2026-11-11'): Transaction =>
  ({ id, kind, amountCentavos: c(pesos), walletId: 'cash', occurredAt: `${day}T08:00:00+08:00`, ...extra })

/** Home's numbers for a student who started with `cash` pesos. */
function home(cash: number, items: SchoolExpense[] = [], txs: Transaction[] = [], o: { today?: string; next?: string; classDays?: number[] } = {}): SafeToSpend {
  const allowance: Allowance = { amountCentavos: c(1500), frequency: 'weekly', nextDate: o.next ?? NEXT, countClassDays: !!o.classDays, classWeekdays: o.classDays ?? [] }
  return safeToSpend({
    wallets: [{ id: 'cash', name: 'Cash', type: 'spending', openingCentavos: c(cash), archived: false }],
    transactions: txs,
    budgetTransactions: budgetSpending(txs, items),
    allowance,
    setAsideCentavos: setAsideTotal(items, txs),
    now: new Date(`${o.today ?? THU}T12:00:00+08:00`),
  })
}

// One of everything. Still to pay: Leo ₱60 (late), rent ₱3,000 (late, ₱1,000 saved), load ₱99 (saved), Mia ₱150 of ₱200,
// org ₱180 (due on the next baon's own day) and Carlo ₱80 (no date). Done or not mine to pay: trip, Ana and Ben.
const rent = plan('rent', 3000, '2026-11-10', 1000, { title: 'Rent', repeat: 'monthly' })
const load = plan('load', 99, '2026-11-13', 99, { title: 'Load promo', kind: 'bill' })
const org = plan('org', 180, NEXT, 0, { title: 'Org fee' })
const trip = plan('trip', 250, '2026-11-09', 250, { title: 'Field trip' })
const mixedItems = [org, trip, load, rent]
const mixedTxs = [
  tx('carlo', 'borrow', 80, { person: 'Carlo' }),
  tx('mia', 'borrow', 200, { person: 'Mia', dueDate: '2026-11-16' }),
  tx('leo', 'borrow', 60, { person: 'Leo', dueDate: '2026-11-09' }),
  tx('ana', 'borrow', 100, { person: 'Ana', dueDate: '2026-11-13' }),
  tx('ben', 'lend', 40, { person: 'Ben', dueDate: '2026-11-13' }),
  tx('mia-part', 'repay', 50, { person: 'Mia', linkedId: 'mia' }),
  tx('ana-all', 'repay', 100, { person: 'Ana', linkedId: 'ana' }),
  tx('pay-trip', 'expense', 250, { categoryId: 'school', linkedId: 'trip' }),
]

describe('planItems', () => {
  const list = planItems(mixedItems, mixedTxs)

  it('lists unpaid bills, school expenses and the utang still owed, by due date, no date last', () => {
    expect(list.map((i) => [i.id, i.kind, i.title, i.date, i.amount, i.saved, i.categoryId])).toEqual([
      ['leo', 'utang', 'Leo', '2026-11-09', c(60), c(60), undefined],
      ['rent', 'bill', 'Rent', '2026-11-10', c(3000), c(1000), 'other'],
      ['load', 'bill', 'Load promo', '2026-11-13', c(99), c(99), 'load'],
      ['mia', 'utang', 'Mia', '2026-11-16', c(150), c(150), undefined], // partly paid back: what's left, all held back
      ['org', 'school', 'Org fee', NEXT, c(180), 0, 'school'],
      ['carlo', 'utang', 'Carlo', undefined, c(80), c(80), undefined],
    ])
  })

  it('carries its own record, so tapping a name can edit it', () => {
    const by = (id: string) => list.find((i) => i.id === id)!
    expect([by('rent').school, by('rent').utang]).toEqual([rent, undefined])
    expect([by('mia').utang?.tx.id, by('mia').utang?.left, by('mia').school]).toEqual(['mia', c(150), undefined])
  })

  it('is empty with nothing planned', () => expect(planItems([], [])).toEqual([]))
})

describe('paidItems', () => {
  it('lists paid bills, school expenses and utang payments with what was really paid, newest first', () => {
    const txs = [
      tx('lunch', 'expense', 80, { categoryId: 'food' }),
      tx('pay-trip', 'expense', 260, { linkedId: 'trip' }, '2026-11-06'), // planned ₱250
      tx('mia', 'borrow', 200, { person: 'Mia' }, '2026-11-01'),
      tx('mia-part', 'repay', 50, { person: 'Mia', linkedId: 'mia' }, '2026-11-08'),
      tx('gone', 'repay', 30, { person: 'Rei', linkedId: 'deleted' }, '2026-11-03'),
      tx('ben-back', 'collect', 40, { person: 'Ben', linkedId: 'ben' }, '2026-11-09'),
      tx('org-refund', 'refund', 180, { linkedId: 'org' }, '2026-11-09'),
      tx('pay-load', 'expense', 99, { linkedId: 'load' }, '2026-11-07'),
    ]
    const list = paidItems(mixedItems, txs)
    expect(list.map((p) => [p.id, p.kind, p.title, p.paidOn, p.amount])).toEqual([
      ['mia-part', 'utang', 'Mia', '2026-11-08', c(50)],
      ['pay-load', 'bill', 'Load promo', '2026-11-07', c(99)],
      ['pay-trip', 'school', 'Field trip', '2026-11-06', c(260)],
      ['gone', 'utang', 'Rei', '2026-11-03', c(30)],
    ])
    expect([list[1].payment, list[1].school, list[1].categoryId]).toEqual([txs[7], load, 'load'])
    expect([list[0].payment, list[0].school]).toEqual([txs[3], undefined])
  })

  it('goes by the moment it was paid, on the Manila day', () => {
    // 16:30 UTC on the 10th is 00:30 on the 11th in Manila: 20 minutes after the other payment.
    const early = tx('early', 'expense', 99, { linkedId: 'load', occurredAt: '2026-11-11T00:10:00+08:00' })
    const late = tx('late', 'expense', 250, { linkedId: 'trip', occurredAt: '2026-11-10T16:30:00Z' })
    expect(paidItems(mixedItems, [early, late]).map((p) => [p.id, p.paidOn])).toEqual([['late', '2026-11-11'], ['early', '2026-11-11']])
  })
})

describe('planTotals', () => {
  it('splits at the next baon: late and dated before it, then due on that very day, later or no date', () => {
    // Wallet: 2,389 + 80 + 200 + 60 + 100 − 40 − 50 − 100 − 250 = 2,389. Held: 1,099 saved + 290 utang → ₱1,000 ready to spend.
    const today = home(2389, mixedItems, mixedTxs)
    const t = planTotals({ items: planItems(mixedItems, mixedTxs), today, nextBaon: NEXT })
    expect(t.before.map((i) => i.id)).toEqual(['leo', 'rent', 'load', 'mia'])
    expect(t.after.map((i) => i.id)).toEqual(['org', 'carlo'])
    // 60 + 3,000 + 99 + 150 = 3,309 to pay, 60 + 1,000 + 99 + 150 = 1,309 ready; only ₱1,000 of the missing ₱2,000 is there
    expect(t).toMatchObject({ toPay: c(3309), ready: c(1309), gap: c(2000), canSet: c(1000), short: c(1000), budgetNow: c(200), budgetAfter: 0 })
  })

  const due = '2026-11-14'
  it.each<[string, number, SchoolExpense[], number, number[]]>([
    //                                                       cash, plans, spent today, [to pay, ready, gap, can set, short, budget now, after]
    ['nothing planned', 500, [], 0, [0, 0, 0, 0, 0, 100, 100]],
    ['everything set aside', 1300, [plan('a', 300, due, 300)], 0, [300, 300, 0, 0, 0, 200, 200]],
    ['not set aside, enough money', 1300, [plan('a', 300, due)], 0, [300, 0, 300, 300, 0, 260, 200]],
    ['the same after spending ₱100 today', 1300, [plan('a', 300, due)], 100, [300, 0, 300, 300, 0, 260, 200]],
    ['partly saved', 1300, [plan('a', 300, due, 100)], 0, [300, 100, 200, 200, 0, 240, 200]],
    ['rounds down to whole pesos', 1303.5, [plan('a', 300, due)], 0, [300, 0, 300, 300, 0, 260, 200]],
    ['not enough money', 200, [plan('a', 300, due)], 0, [300, 0, 300, 200, 100, 40, 0]],
    ['no free money at all', 300, [plan('a', 300, due, 300), plan('b', 80, due)], 0, [380, 300, 80, 0, 80, 0, 0]],
    ['more held back than there is', 100, [plan('a', 150, due, 150), plan('b', 80, due)], 0, [230, 150, 80, 0, 130, 0, 0]],
    ['all "set aside", but the money was spent', 100, [plan('a', 150, due, 150)], 0, [150, 150, 0, 0, 50, 0, 0]],
    ['a plan after the next baon is not asked for now', 1300, [plan('a', 300, '2026-11-20')], 0, [0, 0, 0, 0, 0, 260, 260]],
  ])('%s', (_, cash, items, spent, [toPay, ready, gap, canSet, short, budgetNow, budgetAfter]) => {
    const txs = spent ? [tx('lunch', 'expense', spent, {}, THU)] : []
    const today = home(cash, items, txs)
    const t = planTotals({ items: planItems(items, txs), today, nextBaon: NEXT })
    expect(t).toMatchObject({ toPay: c(toPay), ready: c(ready), gap: c(gap), canSet: c(canSet), short: c(short), budgetNow: c(budgetNow), budgetAfter: c(budgetAfter) })
    expect(t.budgetNow).toBe(today.dailyBudget) // Plan and Home show the same number
  })

  it('a late baon: what is due today still counts as before it', () => {
    // Expected Jan 4, today is Jan 5: ₱500 has to last 1 day
    const TUE = '2027-01-05', items = [plan('a', 99, TUE)], today = home(500, items, [], { today: TUE, next: '2027-01-04' })
    const nextBaon = nextBaonDay({ amountCentavos: 0, frequency: 'weekly', nextDate: '2027-01-04', countClassDays: false, classWeekdays: [] }, TUE)
    const t = planTotals({ items: planItems(items, []), today, nextBaon })
    expect([t.before.map((i) => i.id), t.after]).toEqual([['a'], []])
    expect(t).toMatchObject({ toPay: c(99), gap: c(99), canSet: c(99), short: 0, budgetNow: c(500), budgetAfter: c(401) })
  })

  it('no class today: ₱0 before and after, but the money can still be set aside', () => {
    const items = [plan('a', 300, '2026-11-18')]
    const today = home(1300, items, [], { today: SAT, next: '2026-11-21', classDays: [1, 2, 3, 4, 5] })
    expect(planTotals({ items: planItems(items, []), today, nextBaon: '2026-11-21' })).toMatchObject({ canSet: c(300), short: 0, budgetNow: 0, budgetAfter: 0 })
  })

  it('setting it aside really gives the daily budget it promised, on both pages', () => {
    const items = [plan('a', 300, '2026-11-13', 100), plan('b', 250, '2026-11-15')], txs = [tx('lunch', 'expense', 100, {}, THU)]
    const before = home(1300, items, txs), list = planItems(items, txs)
    const t = planTotals({ items: list, today: before, nextBaon: NEXT })
    expect([t.canSet, t.budgetNow, t.budgetAfter]).toEqual([c(450), c(240), c(150)]) // 1,200 ÷ 5, then 750 ÷ 5

    const parts = setAsideParts(list, t.before.map((i) => i.id), before.readyToSpend)
    const saved = items.map((i) => withSaved(i, (i.savedCentavos ?? 0) + (parts.get(i.id) ?? 0)))
    const after = home(1300, saved, txs)
    expect([after.dailyBudget, after.leftToday]).toEqual([c(150), c(50)])
    expect(planTotals({ items: planItems(saved, txs), today: after, nextBaon: NEXT })).toMatchObject({ gap: 0, canSet: 0, short: 0, budgetNow: c(150), budgetAfter: c(150) })
  })
})

describe('budgetIf', () => {
  it.each<[string, SafeToSpend, number, number]>([
    ['no change is today’s budget', home(1300), 0, 260],
    ['₱200 freed', home(1300), 200, 300],
    ['₱300 held', home(1300), -300, 200],
    ['all of it held', home(1300), -1300, 0],
    ['more held than there is', home(1300), -2000, 0],
    ['today’s spending is added back', home(1300, [], [tx('lunch', 'expense', 100, {}, THU)]), -300, 200],
    ['freeing less than what is missing', home(100, [plan('a', 150, SAT, 150)]), 20, 0], // ₱50 missing
    ['freeing more than what is missing', home(100, [plan('a', 150, SAT, 150)]), 150, 20], // (−50 + 150) ÷ 5
    ['no class today', home(1300, [], [], { today: SAT, next: '2026-11-21', classDays: [1, 2, 3, 4, 5] }), 200, 0],
  ])('%s', (_, today, change, budget) => expect(budgetIf(today, c(change))).toBe(c(budget)))
})

describe('setAsideParts', () => {
  // Not in due order on purpose: a (Nov 13) misses ₱200, b (Nov 15) ₱250, c (Nov 20) ₱100.
  const items = planItems([plan('c', 100, '2026-11-20'), plan('b', 250, '2026-11-15'), plan('a', 300, '2026-11-13', 100), plan('done', 90, '2026-11-12', 90)], []).reverse()
  const all = ['c', 'done', 'b', 'a']

  it.each<[string, string[], number, Record<string, number>]>([
    ['enough for everything; a fully saved one is left out', all, 1000, { a: 200, b: 250, c: 100 }],
    ['exactly enough', all, 550, { a: 200, b: 250, c: 100 }],
    ['stops halfway through the second one', all, 350, { a: 200, b: 150 }],
    ['stops halfway through the first one', all, 50, { a: 50 }],
    ['only the ones picked', ['b'], 1000, { b: 250 }],
    ['no free money', all, 0, {}],
    ['less than nothing free', all, -50, {}],
    ['nothing picked', [], 1000, {}],
  ])('%s', (_, ids, free, parts) => {
    const expected = Object.fromEntries(Object.entries(parts).map(([id, pesos]) => [id, c(pesos)]))
    expect(Object.fromEntries(setAsideParts(items, ids, c(free)))).toEqual(expected)
  })

  it('never touches utang, even one due first', () => {
    const mia = { id: 'mia', kind: 'utang' as const, title: 'Mia', date: '2026-11-10', amount: c(200), saved: 0 }
    expect(Object.fromEntries(setAsideParts([mia, ...items], ['mia', 'a'], c(150)))).toEqual({ a: c(150) })
  })
})

describe('asideInfo (the "Set aside now" switch)', () => {
  const fresh = { amount: c(300), already: 0, date: '2026-11-13', nextBaon: NEXT, free: c(1000), released: false, editing: false }
  const edit = { ...fresh, editing: true }

  it.each<[string, Parameters<typeof asideInfo>[0], boolean, boolean, number]>([
    //                                                                                                 fits, on, saved
    ['new, due before the next baon: on by itself', fresh, true, true, 300],
    ['new, due on the next baon’s day: off', { ...fresh, date: NEXT }, true, false, 0],
    ['new, no date yet: off', { ...fresh, date: '' }, true, false, 0],
    ['new, due later but switched on', { ...fresh, date: '2026-12-01', aside: true }, true, true, 300],
    ['new, switched off', { ...fresh, aside: false }, true, false, 0],
    ['exactly enough free money', { ...fresh, free: c(300) }, true, true, 300],
    ['one centavo short: off, even if switched on', { ...fresh, free: c(300) - 1, aside: true }, false, false, 0],
    ['more held back than there is', { ...fresh, free: c(-50) }, false, false, 0],
    ['editing a partly saved one keeps what it has', { ...edit, already: c(100), aside: false }, true, false, 100],
    ['editing a partly saved one, switched on: only the rest is needed', { ...edit, already: c(100), free: c(200), aside: true }, true, true, 300],
    ['editing, switched off by hand: the money goes back', { ...edit, already: c(300), aside: false, released: true }, true, false, 0],
    ['editing to a bigger amount than there is money for keeps what it has', { ...edit, amount: c(500), already: c(300), free: c(100), aside: true }, false, false, 300],
    ['editing to a smaller amount needs no free money', { ...edit, amount: c(200), already: c(300), free: c(-50), aside: true }, true, true, 200],
    ['a partly saved one never keeps more than its new amount', { ...edit, amount: c(80), already: c(100), aside: false }, true, false, 80],
  ])('%s', (_, input, fits, aside, saved) => {
    expect(asideInfo(input)).toEqual({ fits, aside, saved: c(saved) })
  })
})
