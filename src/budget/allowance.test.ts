/*
 * allowance.test.ts · The class days labels, when the next allowance comes, and what the
 * "Class days" pop-up on Plan saves: class days and breaks, without changing days that already passed.
 * Run: npm test
 */
import { describe, expect, it } from 'vitest'
import { advanceNextDate, afterAllowanceLogged, AllowanceSchema, classDaysText, editableBreak, nextBaonDay, planDaysText, withClassDays, type Allowance } from './allowance.ts'

/** Allowance with the given class days. */
const with_ = (classWeekdays: number[], countClassDays = true): Allowance =>
  ({ amountCentavos: 0, frequency: 'weekly', nextDate: '2026-11-15', countClassDays, classWeekdays })

describe('classDaysText', () => {
  it('names a run of days as a range', () => expect(classDaysText(with_([6, 1, 2, 3, 4, 5]))).toBe('Mon–Sat'))
  it('lists days that are not in a row', () => expect(classDaysText(with_([1, 3, 5]))).toBe('Mon, Wed, Fri'))
  it('lists two days instead of a range', () => expect(classDaysText(with_([1, 2]))).toBe('Mon, Tue'))
  it('says every day when all days or the switch is off', () => {
    expect(classDaysText(with_([0, 1, 2, 3, 4, 5, 6]))).toBe('Every day')
    expect(classDaysText(with_([1], false))).toBe('Every day')
  })
  it('says none when no day is picked', () => expect(classDaysText(with_([]))).toBe('None'))
})

describe('advanceNextDate', () => {
  const weekly = { ...with_([1, 2, 3, 4, 5, 6]), nextDate: '2026-11-15' }
  it('moves to the next cycle after "Yes, it arrived"', () => {
    expect(advanceNextDate(weekly, '2026-11-15')).toBe('2026-11-22')
    expect(advanceNextDate({ ...weekly, frequency: 'monthly' }, '2026-11-15')).toBe('2026-12-15')
  })
  it('skips whole cycles when answered late', () => {
    expect(advanceNextDate(weekly, '2026-11-24')).toBe('2026-11-29')
  })
  it('a late baon ("Not yet", came Wed) keeps the usual Sunday', () => {
    expect(advanceNextDate({ ...weekly, nextDate: '2026-11-18', lateFrom: '2026-11-15' }, '2026-11-18')).toBe('2026-11-22')
  })
  it('asks for a date when the allowance is irregular', () => {
    expect(advanceNextDate({ ...weekly, frequency: 'irregular' }, '2026-11-15')).toBeNull()
  })
})

describe('afterAllowanceLogged (Add → Allowance)', () => {
  const weekly = { ...with_([1, 2, 3, 4, 5, 6]), nextDate: '2026-11-15' }
  it('on or after allowance day it answers the check-in: next date moves a cycle', () => {
    expect(afterAllowanceLogged(weekly, '2026-11-15')?.nextDate).toBe('2026-11-22')
  })
  it('while waiting after "Not yet" it keeps the usual day and stops waiting', () => {
    const waiting = { ...weekly, nextDate: '2026-11-18', lateFrom: '2026-11-15' }
    expect(afterAllowanceLogged(waiting, '2026-11-16')).toMatchObject({ nextDate: '2026-11-22', lateFrom: undefined })
  })
  it('extra money mid-cycle, or an irregular schedule, leaves the date alone', () => {
    expect(afterAllowanceLogged(weekly, '2026-11-12')).toBeNull()
    expect(afterAllowanceLogged({ ...weekly, frequency: 'irregular' }, '2026-11-15')).toBeNull()
  })
})

// Breaks around Wednesday Jan 13, 2027
const TODAY = '2027-01-13'
type Break = { from: string; to: string }
const PAST = { from: '2027-01-04', to: '2027-01-08' }
const CURRENT = { from: '2027-01-11', to: '2027-01-15' }
const UPCOMING = { from: '2027-01-25', to: '2027-01-29' }
const LATER = { from: '2027-02-08', to: '2027-02-10' }
/** Mon to Fri classes with these breaks. */
const onBreaks = (...breaks: Break[]): Allowance => ({ ...with_([1, 2, 3, 4, 5]), nextDate: '2027-01-17', breaks })

describe('nextBaonDay (what Plan counts as "before the next baon")', () => {
  it.each([
    ['still coming', '2027-01-17', '2027-01-17'],
    ['tomorrow', '2027-01-14', '2027-01-14'],
    ['due today: today’s bills are still before it', TODAY, '2027-01-14'],
    ['late', '2027-01-04', '2027-01-14'],
  ])('%s', (_, nextDate, expected) => expect(nextBaonDay({ ...with_([1]), nextDate }, TODAY)).toBe(expected))
})

describe('editableBreak', () => {
  it.each<[string, Allowance, Break | undefined]>([
    ['the current one first', onBreaks(UPCOMING, PAST, CURRENT), CURRENT],
    ['else the nearest upcoming one', onBreaks(LATER, PAST, UPCOMING), UPCOMING],
    ['its last day still counts', onBreaks({ from: '2027-01-11', to: TODAY }), { from: '2027-01-11', to: TODAY }],
    ['not one that is over', onBreaks(PAST, { from: '2027-01-11', to: '2027-01-12' }), undefined],
    ['none saved yet', with_([1]), undefined],
  ])('%s', (_, allowance, expected) => expect(editableBreak(allowance, TODAY)).toEqual(expected))
})

describe('withClassDays', () => {
  /** The breaks left after saving the pop-up with this break (null = switched off), oldest first. */
  const save = (allowance: Allowance, rest: Break | null) =>
    [...(withClassDays(allowance, { days: [1, 2, 3, 4, 5], only: true, rest }, TODAY).breaks ?? [])].sort((a, b) => a.from.localeCompare(b.from))

  it('saves the days and the switch, keeps everything else, and changes only its copy', () => {
    const waiting: Allowance = { ...onBreaks(PAST, CURRENT), amountCentavos: 150000, lateFrom: '2027-01-10' }, before = structuredClone(waiting)
    const saved = withClassDays(waiting, { days: [1, 3], only: false, rest: CURRENT }, TODAY)
    expect(AllowanceSchema.parse(saved)).toEqual({ ...waiting, classWeekdays: [1, 3], countClassDays: false })
    withClassDays(waiting, { days: [1, 3], only: true, rest: null }, TODAY)
    expect(waiting).toEqual(before)
  })

  it.each<[string, Allowance, Break[]]>([
    ['one that started before today ended yesterday', onBreaks(PAST, CURRENT), [PAST, { from: '2027-01-11', to: '2027-01-12' }]],
    ['one that started yesterday keeps that day', onBreaks({ from: '2027-01-12', to: '2027-01-20' }), [{ from: '2027-01-12', to: '2027-01-12' }]],
    ['one that started today is gone', onBreaks(PAST, { from: TODAY, to: '2027-01-15' }), [PAST]],
    ['an upcoming one is gone', onBreaks(PAST, UPCOMING), [PAST]],
    ['a past one stays', onBreaks(PAST), [PAST]],
    ['there was none', with_([1]), []],
  ])('break switched off: %s', (_, allowance, expected) => expect(save(allowance, null)).toEqual(expected))

  const moved = { from: '2027-01-26', to: '2027-02-02' }
  it.each<[string, Allowance, Break, Break[]]>([
    // saved breaks, what was picked, breaks after
    ['the first one', with_([1]), UPCOMING, [UPCOMING]],
    ['added after a past one, from today', onBreaks(PAST), { from: TODAY, to: '2027-01-15' }, [PAST, { from: TODAY, to: '2027-01-15' }]],
    ['the current one made longer', onBreaks(PAST, CURRENT), { from: '2027-01-11', to: '2027-01-20' }, [PAST, { from: '2027-01-11', to: '2027-01-20' }]],
    ['the upcoming one moved', onBreaks(PAST, UPCOMING), moved, [PAST, moved]],
    ['only the nearest one is replaced', onBreaks(LATER, UPCOMING), moved, [moved, LATER]],
    ['nothing changed', onBreaks(PAST, CURRENT), CURRENT, [PAST, CURRENT]],
    // Days that already passed keep their break (or none), so the streak can't change.
    ['a started one can’t start later', onBreaks(CURRENT), { from: '2027-01-14', to: '2027-01-20' }, [{ from: '2027-01-11', to: '2027-01-20' }]],
    ['a started one can’t start earlier', onBreaks(CURRENT), { from: '2027-01-05', to: '2027-01-20' }, [{ from: '2027-01-11', to: '2027-01-20' }]],
    ['a started one can’t end before today', onBreaks(CURRENT), { from: '2027-01-11', to: '2027-01-12' }, [{ from: '2027-01-11', to: TODAY }]],
    ['a new one can’t start before today', onBreaks(PAST), CURRENT, [PAST, { from: TODAY, to: '2027-01-15' }]],
    ['one that is all in the past becomes just today', onBreaks(PAST), { from: '2027-01-09', to: '2027-01-10' }, [PAST, { from: TODAY, to: TODAY }]],
    ['it can’t end before it starts', with_([1]), { from: '2027-01-20', to: '2027-01-18' }, [{ from: '2027-01-20', to: '2027-01-20' }]],
    ['one over a later one: both stay as they are', onBreaks(UPCOMING, LATER), { from: '2027-02-01', to: '2027-02-12' }, [{ from: '2027-02-01', to: '2027-02-12' }, LATER]],
    ['an upcoming one can’t start before today', onBreaks(UPCOMING), { from: '2027-01-11', to: '2027-01-29' }, [{ from: TODAY, to: '2027-01-29' }]],
  ])('break saved: %s', (_, allowance, rest, expected) => expect(save(allowance, rest)).toEqual(expected))
})

describe('planDaysText (the button on top of Plan)', () => {
  it.each<[string, Allowance]>([
    ['Mon to Fri', with_([5, 1, 2, 3, 4])],
    ['Mon to Wed', with_([1, 2, 3])],
    ['Mon, Wed', with_([3, 1])],
    ['Mon, Tue', with_([1, 2])],
    ['Every day', with_([0, 1, 2, 3, 4, 5, 6])],
    ['Every day', with_([1, 3], false)],
    ['Break, Jan 11 to Jan 15', onBreaks(PAST, CURRENT, UPCOMING)],
    ['Break, Jan 25 to Jan 29', onBreaks(PAST, UPCOMING)],
    ['Break, Jan 28 to Feb 3', { ...with_([1], false), breaks: [{ from: '2027-01-28', to: '2027-02-03' }] }],
    ['Break, Jan 13', onBreaks({ from: TODAY, to: TODAY })],
    ['Pick class days', with_([])],
    ['Every day', with_([], false)],
    ['Break, Jan 11 to Jan 13', onBreaks({ from: '2027-01-11', to: TODAY })], // last day
    ['Mon to Fri', onBreaks(PAST, { from: '2027-01-11', to: '2027-01-12' })], // over since yesterday
  ])('%s', (text, allowance) => expect(planDaysText(allowance, TODAY)).toBe(text))
})
