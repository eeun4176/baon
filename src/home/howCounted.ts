/*
 * howCounted.ts · The sums behind Home's "How it's counted" pop-up and its "Spent per day" bars.
 * Today's own numbers come from safeToSpend(), so the pop-up and the Today card always agree.
 * Money is in centavos.
 */
import type { Allowance } from '../budget/allowance.ts'
import { addDays, daysBetween } from '../budget/days.ts'
import { counts, type SafeToSpend } from '../budget/safeToSpend.ts'
import type { Transaction } from '../ledger/ledger.ts'
import { utangList } from '../ledger/utang.ts'
import { paidWith, savedOf, type SchoolExpense } from '../plan/school.ts'
import type { DaySnapshot } from '../streak/streak.ts'
import { tr } from '../i18n/i18n.ts'

/** Ready to spend, today's budget, what's left of it (below 0 = over), and the budget of each day after today. */
export function countToday(r: SafeToSpend, budgetDays: string[]): { ready: number; perDay: number; left: number; nextDays: number } {
  const ready = Math.max(0, r.readyToSpend)
  const after = budgetDays.filter((day) => day > r.today).length
  const nextDays = after ? Math.max(0, Math.floor((ready - Math.max(0, r.leftToday)) / after / 100) * 100) : 0
  return { ready, perDay: r.dailyBudget, left: r.leftToday, nextDays }
}

/** Today and the next 4 days, never past the day before the next allowance, and whether each counts toward the budget. */
export function daysLeft(today: string, allowance: Allowance): { day: string; hasClass: boolean }[] {
  return Array.from({ length: Math.min(5, Math.max(0, daysBetween(today, allowance.nextDate))) }, (_, i) => {
    const day = addDays(today, i)
    return { day, hasClass: counts(day, allowance) }
  })
}

/** What is held back, nearest due date first: at most 3 lines, the last one adding up the rest. */
export function heldList(schoolExpenses: SchoolExpense[], transactions: Transaction[], forLater: number): { name: string; amount: number }[] {
  const lines = [
    ...schoolExpenses.filter((item) => savedOf(item) > 0 && !paidWith(item, transactions)).map((item) => ({ name: item.title, amount: savedOf(item), due: item.dueDate })),
    ...utangList(transactions).filter((u) => u.owe && u.left > 0).map((u) => ({ name: tr('Utang · {0}', u.tx.person ?? ''), amount: u.left, due: u.tx.dueDate ?? '9999' })), // no date: last
  ].sort((a, b) => a.due.localeCompare(b.due)).map(({ name, amount }) => ({ name, amount }))
  if (forLater > 0) lines.push({ name: tr('For later'), amount: forLater })
  if (lines.length <= 3) return lines
  return [...lines.slice(0, 2), { name: tr('Other plans'), amount: lines.slice(2).reduce((sum, line) => sum + line.amount, 0) }]
}

/** One day's spending: the real amount, and the part measured against the budget (`counted`, all of it if left out). */
interface DaySpent {
  spent: number
  counted?: number
}

/** One day's bar: how much it went over its budget, and its height in % of that budget. */
export function dayBar(day: DaySpent & { budget?: number }, dailyBudget: number): { overBy: number; height: number } {
  const budget = day.budget ?? dailyBudget
  const counted = day.counted ?? day.spent
  return { overBy: Math.max(0, counted - budget), height: budget > 0 ? Math.min(100, (counted / budget) * 100) : counted ? 100 : 0 }
}

/** What each day is measured against. `planned: false` = no budget of its own (no class, or none saved), so it's never over. */
export function dayBudgets(days: (DaySpent & { day: string })[], snapshots: DaySnapshot[], r: SafeToSpend, dailyBudget: number): (DaySpent & { day: string; budget: number; planned: boolean })[] {
  return days.map(({ day, spent, counted }) => {
    const saved = day === r.today ? { isClassDay: r.isClassDay, dailyBudgetCentavos: r.dailyBudget } : snapshots.find((s) => s.date === day)
    return saved?.isClassDay
      ? { day, spent, counted, budget: saved.dailyBudgetCentavos, planned: true }
      : { day, spent, counted, budget: Math.max(counted ?? spent, dailyBudget), planned: false }
  })
}

/** The width of a text in em (Nunito), for the --em that lets CSS pick the biggest size that fits. */
export function fit(text: string): string {
  const width = (c: string) => (c === '₱' ? 0.7 : /[,. ]/.test(c) ? 0.27 : /[a-z]/.test(c) ? 0.55 : 0.585)
  return ([...text].reduce((sum, c) => sum + width(c), 0) * 1.02).toFixed(2)
}
