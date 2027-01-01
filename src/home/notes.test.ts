/*
 * notes.test.ts · Which notes Home's Today card shows, and in what order. The numbers come from
 * safeToSpend(), so only mixes of notes that can really happen are checked.
 */
import { describe, expect, it } from 'vitest'
import type { Allowance } from '../budget/allowance.ts'
import { safeToSpend } from '../budget/safeToSpend.ts'
import { todayNotes } from './notes.ts'

const DAY = { class: '2026-11-16', off: '2026-11-15' } // a Monday and a Sunday; class days are Monday to Saturday

/** The notes on a day that starts with `has` pesos, with `spent` today and `held` set aside. */
function notes({ day = 'class', has = 600, spent = 0, held = 0, onBreak = false }: { day?: keyof typeof DAY; has?: number; spent?: number; held?: number; onBreak?: boolean }) {
  const today = DAY[day]
  const allowance: Allowance = { amountCentavos: 150000, frequency: 'weekly', nextDate: '2026-11-22', countClassDays: true, classWeekdays: [1, 2, 3, 4, 5, 6], breaks: onBreak ? [{ from: today, to: today }] : [] }
  const noon = `${today}T12:00:00+08:00`
  return todayNotes(safeToSpend({
    wallets: [{ id: 'cash', name: 'Cash', type: 'spending', openingCentavos: has * 100, archived: false }],
    transactions: spent ? [{ id: 't1', kind: 'expense', amountCentavos: spent * 100, walletId: 'cash', occurredAt: noon }] : [],
    allowance, setAsideCentavos: held * 100, now: new Date(noon),
  }), onBreak)
}

describe('the notes on the Today card', () => {
  it.each<[string, Parameters<typeof notes>[0], string[]]>([
    ['nothing spent', {}, []],
    ['within the budget', { spent: 50 }, []],
    ['a no-class day without spending', { day: 'off' }, []],
    ['over on a class day', { spent: 200 }, ['over']],
    ['spent on a no-class day', { day: 'off', spent: 50 }, ['dayOff']],
    ['on a break', { onBreak: true }, ['break']],
    ['on a break, on a day that usually has no class', { day: 'off', spent: 50, onBreak: true }, ['break']],
    ['over while on a break', { spent: 200, onBreak: true }, ['breakOver', 'break']],
    ['more held back than there is', { held: 650 }, ['short']],
    ['wallets below zero', { has: 100, spent: 150 }, ['belowZero', 'over']],
    ['wallets below zero and money held back: only the first money note', { has: 100, spent: 150, held: 50 }, ['belowZero', 'over']],
    ['wallets below zero on a no-class day', { day: 'off', has: 100, spent: 150 }, ['belowZero', 'dayOff']],
    ['the most there can be', { has: 100, spent: 150, onBreak: true }, ['belowZero', 'breakOver', 'break']],
  ])('%s', (_, day, expected) => {
    expect(notes(day)).toEqual(expected)
  })

  it('never more than 3, always in the same order', () => {
    const order = ['belowZero', 'short', 'over', 'dayOff', 'breakOver', 'break']
    for (const day of ['class', 'off'] as const)
      for (const has of [0, 100, 600])
        for (const spent of [0, 50, 200, 700])
          for (const held of [0, 90, 650])
            for (const onBreak of [false, true]) {
              const shown = notes({ day, has, spent, held, onBreak })
              expect(shown.length).toBeLessThanOrEqual(3)
              expect(shown).toEqual(order.filter((id) => shown.some((note) => note === id)))
            }
  })
})
