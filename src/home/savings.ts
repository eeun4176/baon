/*
 * savings.ts · Home's "Ipon cast" estimate and "Usual expenses" numbers. Pure functions, so they can be tested.
 *
 * Outlook: on each logged class day of the last 4 weeks, what was left of that day's budget
 * (budget − spent, without money set aside before; negative when over). Its average, times the budget days in the next 30 days,
 * is "about ₱X a month if you keep this up". Needs 5 such days first, so a single lucky day
 * doesn't promise too much. Under ₱1 a day left (or exactly on budget) is "Right on budget", not "over".
 *
 * topSpending: the week's top category ("Food took ₱820"). usualExpenses: the donut's slices.
 */
import { addDays, daysBetween } from '../budget/days.ts'
import type { Allowance } from '../budget/allowance.ts'
import { counts } from '../budget/safeToSpend.ts'
import { spentByCategory } from '../history/history.ts'
import type { Transaction } from '../ledger/ledger.ts'
import type { Day } from '../streak/streak.ts'
import { tr } from '../i18n/i18n.ts'

export const MIN_DAYS = 5 // logged class days needed before showing an estimate
const LOOKBACK = 28

export interface Outlook {
  count: number // logged class days with a saved budget in the last 4 weeks
  perDay: number // average left over per day (centavos, whole pesos; negative = over on average)
  over: boolean // the real average (before cutting to whole pesos) is below ₱0; perDay 0 alone can't tell
  perMonth: number // perDay × budget days in the next 30 days
  sixMonths: number
  daysPerMonth: number // budget days in the next 30 days (for "₱20 less a day saves ₱X a month")
}

/** "If you keep this up" estimate from the streak's days. `count < MIN_DAYS` = not enough yet. */
export function iponOutlook(days: Map<string, Day>, allowance: Allowance, today: string): Outlook {
  let count = 0
  let left = 0
  for (const [day, d] of days) {
    if (day >= today || daysBetween(day, today) > LOOKBACK) continue
    if ((d.status !== 'on' && d.status !== 'over') || d.budget === undefined) continue
    count++
    left += d.budget - d.counted
  }
  let daysPerMonth = 0
  for (let i = 0; i < 30; i++) if (counts(addDays(today, i), allowance)) daysPerMonth++
  const perDay = count ? Math.trunc(left / count / 100) * 100 : 0
  const perMonth = perDay * daysPerMonth
  return { count, perDay, over: left < 0, perMonth, sixMonths: perMonth * 6, daysPerMonth }
}

/**
 * What the student spent most on in the last 7 days (the line under the donut):
 * the top category, its total, everything spent, and its share in whole percent. null = nothing spent.
 */
export function topSpending(transactions: Transaction[], today: string): { label: string; spent: number; total: number; percent: number } | null {
  const rows = spentByCategory(transactions, addDays(today, -6), today)
  if (!rows.length) return null
  const total = rows.reduce((s, r) => s + r.spent, 0)
  return { label: rows[0].label, spent: rows[0].spent, total, percent: Math.round((rows[0].spent / total) * 100) }
}

/**
 * Home's "Usual expenses" donut: spending per category in the last 7 days, biggest first, as the top 4
 * plus "Others" for the rest (so 5 slices at most). `id` is the category's, or 'rest'. Percents are whole and of everything spent.
 */
export function usualExpenses(transactions: Transaction[], today: string): { total: number; rows: { id: string; label: string; spent: number; percent: number }[] } {
  const all = spentByCategory(transactions, addDays(today, -6), today)
  const total = all.reduce((s, r) => s + r.spent, 0)
  const rest = all.slice(4).reduce((s, r) => s + r.spent, 0)
  const rows = [...all.slice(0, 4), ...(rest ? [{ categoryId: 'rest', label: tr('Others'), spent: rest }] : [])]
  return { total, rows: rows.map((r) => ({ id: r.categoryId, label: r.label, spent: r.spent, percent: Math.round((r.spent / total) * 100) })) }
}
