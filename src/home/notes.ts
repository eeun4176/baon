/*
 * notes.ts · Which notes Home's Today card has, in the order they show. Drawn by TodayNotes.tsx.
 * A break day always counts toward the budget, so `over` and `dayOff` never come with each other.
 */
import type { SafeToSpend } from '../budget/safeToSpend.ts'

export type NoteId = 'belowZero' | 'short' | 'over' | 'dayOff' | 'breakOver' | 'break'

/** Spent more than today's budget, on a day that counts. */
export const isOver = (r: SafeToSpend): boolean => r.isClassDay && r.leftToday < 0

/** Spent on a no-class day. Not "over": it comes out of the next class days. */
export const isSpentOnDayOff = (r: SafeToSpend): boolean => !r.isClassDay && r.spentToday > 0

/** The notes for today, 3 at most: money problems first, then today's spending, then the break. */
export function todayNotes(r: SafeToSpend, onBreak: boolean): NoteId[] {
  const notes: NoteId[] = []
  if (r.overspent) notes.push('belowZero')
  if (r.holdsExceedMoney) notes.push('short')
  if (isOver(r)) notes.push(onBreak ? 'breakOver' : 'over')
  if (isSpentOnDayOff(r)) notes.push('dayOff')
  if (onBreak) notes.push('break')
  return notes
}
