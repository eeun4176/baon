/*
 * school.test.ts · School-expense rules: only unpaid "Set aside" items are reserved,
 * paying releases the reservation exactly once, and the design's ₱330 example holds.
 * Also partly saved items, old records without the newer fields, the next copy of a repeating item,
 * and which part of a payment counts as the day's spending.
 * Run: npm test
 */
import { describe, expect, it } from 'vitest'
import type { Transaction } from '../ledger/ledger.ts'
import { budgetSpending, categoryOf, copyToAdd, dueSoon, kindOf, nextRepeat, repeatCopy, savedOf, SchoolExpenseSchema, setAsideTotal, sortForList, statusOf, withSaved, type SchoolExpense } from './school.ts'

/** A school expense with sensible defaults. */
const item = (id: string, pesos: number, status: SchoolExpense['status'], dueDate: string): SchoolExpense =>
  ({ id, title: id, template: 'other', estimatedCentavos: pesos * 100, dueDate, status })

/** The expense that pays item `id`. */
const pay = (id: string, pesos: number, day = '2026-11-06'): Transaction =>
  ({ id: `tx-${id}`, kind: 'expense', amountCentavos: pesos * 100, walletId: 'cash', categoryId: 'school', occurredAt: `${day}T12:00:00+08:00`, linkedId: id })

// Sample plan: Org fee ₱180 + Thesis printing ₱150 set aside, PE uniform planned, field trip paid.
const items = [
  item('org', 180, 'setAside', '2026-11-12'),
  item('thesis', 150, 'setAside', '2026-11-13'),
  item('pe', 450, 'planned', '2026-11-28'),
  item('trip', 250, 'setAside', '2026-11-06'),
]
const txs = [pay('trip', 250)]

describe('school expenses', () => {
  it('reserves only unpaid "Set aside" items (design: ₱330)', () => {
    expect(setAsideTotal(items, txs)).toBe(33000)
  })

  it('paying releases the reservation; deleting the payment restores it', () => {
    const paid = [...txs, pay('org', 175)]
    expect(statusOf(items[0], paid)).toBe('paid')
    expect(setAsideTotal(items, paid)).toBe(15000)
    expect(setAsideTotal(items, txs)).toBe(33000)
  })

  it('ignores non-expense entries that happen to link the item', () => {
    const refund: Transaction = { ...pay('org', 180), kind: 'refund' }
    expect(statusOf(items[0], [refund])).toBe('setAside')
  })

  it('lists unpaid by due date, then paid', () => {
    expect(sortForList(items, txs).map((i) => i.id)).toEqual(['org', 'thesis', 'pe', 'trip'])
  })
})

describe('repeating items and due soon', () => {
  it('a monthly item comes back a month later (end of month stays in the month); weekly a week later', () => {
    const rent = { ...item('rent', 3000, 'setAside', '2026-01-31'), repeat: 'monthly' as const }
    expect(nextRepeat(rent)).toMatchObject({ title: 'rent', estimatedCentavos: 300000, status: 'planned', repeat: 'monthly', dueDate: '2026-02-28' }) // never set aside by itself
    expect(nextRepeat(rent)!.id).not.toBe('rent')
    expect(nextRepeat({ ...rent, repeat: 'weekly' })!.dueDate).toBe('2026-02-07')
    expect(nextRepeat(item('once', 100, 'planned', '2026-11-20'))).toBeNull()
  })

  it('due soon: unpaid items due within 3 days or overdue, soonest first', () => {
    // Today Nov 11: org (Nov 12) and thesis (Nov 13) are due soon; pe is later; trip is paid.
    expect(dueSoon([...items, item('late', 50, 'planned', '2026-11-09')], txs, '2026-11-11').map((i) => i.id)).toEqual(['late', 'org', 'thesis'])
  })
})

describe('partly saved items', () => {
  const pe = items[2] // ₱450, planned

  it('old records still load as they are: planned has ₱0 set aside, set aside has all of it', () => {
    expect(items.map((i) => SchoolExpenseSchema.parse(i))).toEqual(items)
    expect(items.map((i) => savedOf(i))).toEqual([18000, 15000, 0, 25000])
  })

  it('never counts more than the item costs', () => {
    expect(savedOf({ ...pe, savedCentavos: 10000 })).toBe(10000)
    expect(savedOf({ ...pe, savedCentavos: 99900 })).toBe(45000)
    expect(savedOf({ ...pe, status: 'setAside', savedCentavos: 10000 })).toBe(45000)
  })

  it('reserves the saved part of unpaid items only', () => {
    const half = { ...pe, savedCentavos: 10000 }
    expect(setAsideTotal([items[0], items[1], half, items[3]], txs)).toBe(43000) // 180 + 150 + 100
    expect(setAsideTotal([half], [pay('pe', 450)])).toBe(0)
  })

  it.each([
    // centavos, status, savedCentavos
    [0, 'planned', undefined],
    [1, 'planned', 1],
    [44999, 'planned', 44999],
    [45000, 'setAside', undefined],
    [50000, 'setAside', undefined],
  ] as const)('withSaved %i: still a valid record after saving, and it can go back', (centavos, status, savedCentavos) => {
    for (const from of [pe, { ...pe, savedCentavos: 20000 }, { ...pe, status: 'setAside' as const }]) {
      const before = structuredClone(from)
      const copy = SchoolExpenseSchema.parse(JSON.parse(JSON.stringify(withSaved(from, centavos))))
      expect(copy).toEqual({ ...pe, status, savedCentavos })
      expect(savedOf(copy)).toBe(Math.min(centavos, 45000))
      expect(withSaved(copy, 0)).toEqual(pe)
      expect(from).toEqual(before) // a copy: the record in memory is untouched
    }
  })

  it('the new fields are checked', () => {
    const ok = { ...pe, kind: 'bill', savedCentavos: 0, categoryId: 'x'.repeat(40) }
    expect(SchoolExpenseSchema.parse(ok)).toEqual(ok)
    for (const bad of [{ kind: 'utang' }, { savedCentavos: -1 }, { savedCentavos: 1.5 }, { categoryId: 'x'.repeat(41) }]) {
      expect(SchoolExpenseSchema.safeParse({ ...pe, ...bad }).success, JSON.stringify(bad)).toBe(false)
    }
  })
})

describe('kind and category', () => {
  it.each<[string, Partial<SchoolExpense>, string, string]>([
    // Records made before kind and category existed
    ['old, once', { title: 'Calculator' }, 'school', 'school'],
    ['old, once, with a load word', { title: 'Load promo' }, 'school', 'school'],
    ['old, once, with a template', { title: 'Shirt', template: 'org' }, 'school', 'school'],
    ['old, repeating', { title: 'Dorm rent', repeat: 'monthly' }, 'bill', 'other'],
    ['old, repeating, with a load word', { title: 'Mobile Data', repeat: 'weekly' }, 'bill', 'load'],
    ['old, repeating, with a template', { title: 'Org dues', template: 'org', repeat: 'monthly' }, 'bill', 'school'],
    // New ones
    ['a saved kind wins over the repeat', { kind: 'school', repeat: 'weekly' }, 'school', 'school'],
    ['a bill paid once', { title: 'Rent', kind: 'bill' }, 'bill', 'other'],
    ['load', { title: 'LOAD promo', kind: 'bill' }, 'bill', 'load'],
    ['Wi-Fi', { title: 'Wi-Fi', kind: 'bill' }, 'bill', 'load'],
    ['wifi', { title: 'Home wifi', kind: 'bill' }, 'bill', 'load'],
    ['a saved category wins over the title', { title: 'Load promo', kind: 'bill', categoryId: 'my-bills' }, 'bill', 'my-bills'],
  ])('%s', (_, extra, kind, category) => {
    const record = { ...item('x', 100, 'planned', '2026-11-20'), ...extra }
    expect([kindOf(record), categoryOf(record)]).toEqual([kind, category])
  })
})

describe('the next copy of a repeating item', () => {
  const rent: SchoolExpense = { ...item('rent', 3000, 'setAside', '2026-11-12'), repeat: 'monthly', kind: 'bill', categoryId: 'my-bills' }
  const copy: SchoolExpense = { ...rent, id: 'copy', status: 'planned', dueDate: '2026-12-12' }
  const paid = [pay('rent', 3000)]

  it('keeps kind and category but starts at ₱0 set aside', () => {
    for (const from of [rent, { ...rent, status: 'planned' as const, savedCentavos: 100000 }]) {
      const next = nextRepeat(from)!
      expect(next).toMatchObject({ status: 'planned', kind: 'bill', categoryId: 'my-bills', dueDate: '2026-12-12' })
      expect([next.savedCentavos, savedOf(next)]).toEqual([undefined, 0])
    }
  })

  it('is added when paying, unless a record with that title, repeat and date is already there', () => {
    expect(copyToAdd(rent, [rent, ...items])).toEqual({ ...copy, id: expect.any(String) })
    expect(copyToAdd(rent, [rent, copy])).toBeNull()
    expect(copyToAdd(rent, [rent, { ...copy, estimatedCentavos: 310000, status: 'setAside' }])).toBeNull() // only its amount was edited
    for (const other of [{ title: 'Dorm' }, { repeat: 'weekly' as const }, { dueDate: '2026-12-15' }]) {
      expect(copyToAdd(rent, [rent, { ...copy, ...other }])?.dueDate, JSON.stringify(other)).toBe('2026-12-12')
    }
    expect(copyToAdd(items[0], items)).toBeNull() // doesn't repeat
  })

  it('is found again when the payment is undone later', () => {
    expect(repeatCopy(rent, [rent, ...items, copy], paid)).toEqual(copy)
    const weekly = { ...rent, repeat: 'weekly' as const }
    expect(repeatCopy(weekly, [{ ...copy, repeat: 'weekly', dueDate: '2026-11-19' }, weekly], paid)?.id).toBe('copy')
    const monthEnd = { ...rent, dueDate: '2026-01-31' }
    expect(repeatCopy(monthEnd, [monthEnd, { ...copy, dueDate: '2026-02-28' }], paid)?.id).toBe('copy')
  })

  it.each<[string, Partial<SchoolExpense>]>([
    ['renamed', { title: 'Dorm rent' }],
    ['another amount', { estimatedCentavos: 310000 }],
    ['another date', { dueDate: '2026-12-15' }],
    ['another repeat', { repeat: 'weekly' }],
    ['another wallet', { walletId: 'gcash' }],
    ['no longer repeats', { repeat: undefined }],
  ])('a copy the student edited (%s) is theirs: left alone', (_, edit) => {
    expect(repeatCopy(rent, [rent, { ...copy, ...edit }], paid)).toBeUndefined()
  })

  it('a copy with money set aside is left alone', () => {
    expect(repeatCopy(rent, [rent, { ...copy, savedCentavos: 100 }], paid)).toBeUndefined()
    expect(repeatCopy(rent, [rent, { ...copy, status: 'setAside' }], paid)).toBeUndefined() // also how an older Baon made them
  })

  it('a copy already paid, no copy, or an item that does not repeat: nothing to remove', () => {
    expect(repeatCopy(rent, [rent, copy], [...paid, pay('copy', 3000)])).toBeUndefined()
    expect(repeatCopy(rent, [rent], paid)).toBeUndefined()
    expect(repeatCopy(items[0], items, [pay('org', 180)])).toBeUndefined()
  })
})

describe('budgetSpending: only what was not set aside is the day’s spending', () => {
  const plans = [items[0], { ...items[2], savedCentavos: 10000 }, item('book', 120, 'planned', '2026-11-20')]

  it.each<[string, string, number, number]>([
    // why, item, pesos paid, pesos counted
    ['all of it was set aside', 'org', 180, 0],
    ['cheaper than planned', 'org', 150, 0],
    ['more than planned: only the extra', 'org', 200, 20],
    ['partly saved: only the rest', 'pe', 450, 350],
    ['partly saved, paid less than that', 'pe', 80, 0],
    ['nothing set aside', 'book', 120, 120],
    ['its plan item is gone', 'deleted', 90, 90],
  ])('%s (%s, ₱%i paid → ₱%i)', (_, id, paid, counted) => {
    expect(budgetSpending([pay(id, paid)], plans)).toEqual([{ ...pay(id, paid), amountCentavos: counted * 100 }])
  })

  it('two payments of one item: the set-aside money is used once, by the first', () => {
    const txs = [pay('org', 100), { ...pay('org', 180), id: 'second' }]
    expect(budgetSpending(txs, plans).map((t) => t.amountCentavos)).toEqual([0, 18000])
  })

  it('keeps every other entry, in the same order, and never changes the real ones', () => {
    const lunch: Transaction = { ...pay('x', 80), id: 'lunch', linkedId: undefined }
    const refund: Transaction = { ...pay('org', 30), id: 'refund', kind: 'refund' }
    const all = [lunch, pay('org', 180), refund, pay('pe', 450)], before = structuredClone(all)
    expect(budgetSpending(all, plans).map((t) => [t.id, t.amountCentavos])).toEqual([['lunch', 8000], ['tx-org', 0], ['refund', 3000], ['tx-pe', 35000]])
    expect(all).toEqual(before)
  })
})

describe('the wallet planned for an item', () => {
  it('is optional, so older items still load, and the next copy of a repeating bill keeps it', () => {
    const old = item('rent', 500, 'planned', '2026-11-12')
    expect(SchoolExpenseSchema.safeParse(old).success).toBe(true)
    const bill: SchoolExpense = { ...old, kind: 'bill', repeat: 'monthly', walletId: 'gcash' }
    expect(SchoolExpenseSchema.parse(bill).walletId).toBe('gcash')
    expect(nextRepeat(bill)?.walletId).toBe('gcash')
  })

  it('changes neither what is held back nor the status', () => {
    const plain = item('rent', 500, 'setAside', '2026-11-12'), withWallet = { ...plain, walletId: 'gcash' }
    expect(setAsideTotal([withWallet], [])).toBe(setAsideTotal([plain], []))
    expect(statusOf(withWallet, [])).toBe('setAside')
  })
})
