/*
 * HeadsUp.tsx · Home's "Heads up" card: what needs attention now, 3 at most.
 *   - first, bills and school expenses due within 3 days or overdue, and not paid yet
 *   - then category limits that are almost or fully used (80% and up), with a bar
 * With nothing due, it says so and offers to add a bill. Plan has the full lists.
 */
import { categoryLabel } from '../add/categories.ts'
import { daysBetween } from '../budget/days.ts'
import { formatPeso } from '../ledger/money.ts'
import { limitStatuses } from '../plan/limits.ts'
import { categoryOf, dueSoon, kindOf, templateLabel, type SchoolExpense } from '../plan/school.ts'
import { useSession } from '../session.ts'
import { CategoryTile } from './CategoryTile.tsx'
import { BellArt, EmptyState } from './EmptyState.tsx'
import { PanelTitle } from './PanelTitle.tsx'
import { tr } from '../i18n/i18n.ts'

const MAX = 3

/** "Today", "Tomorrow", "In 3 days", "1 day late" or "2 days late". */
function whenDue(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate)
  if (days === 0) return tr('Today')
  if (days === 1) return tr('Tomorrow')
  if (days === -1) return tr('1 day late')
  return days > 0 ? tr('In {0} days', days) : tr('{0} days late', -days)
}

/** "Bill", or what kind of school expense: "Org / class fee", or "School" for one without a template. */
function kindText(item: SchoolExpense): string {
  if (kindOf(item) === 'bill') return tr('Bill')
  return item.template === 'other' ? tr('School') : templateLabel(item.template)
}

/** The "Heads up" card: due items first, then limits ("All quiet" when all is well). */
export function HeadsUp({ today }: { today: string }) {
  const { schoolExpenses, limits, transactions } = useSession()
  const rows = [
    ...dueSoon(schoolExpenses, transactions, today).map((i) => ({
      id: i.id, categoryId: categoryOf(i), title: i.title, sub: kindText(i), // paying one logs it under that category
      amount: formatPeso(i.estimatedCentavos), status: whenDue(i.dueDate, today), late: i.dueDate < today, used: 0,
    })),
    ...limitStatuses(limits, transactions).filter((s) => s.level !== 'ok').map((s) => ({
      id: s.categoryId, categoryId: s.categoryId, title: tr('{0} limit', categoryLabel(s.categoryId)), sub: categoryLabel(s.categoryId),
      amount: s.left >= 0 ? tr('{0} left', formatPeso(s.left)) : tr('{0} over', formatPeso(-s.left)), status: tr('of {0}', formatPeso(s.limit)), late: false, used: Math.min(100, Math.round((s.spent / s.limit) * 100)),
    })),
  ].slice(0, MAX)
  return (
    <section aria-labelledby="heads-title" className="animate-rise rounded-[1.75rem] bg-card p-[1.375rem] pb-3">
      <PanelTitle id="heads-title" title={tr('Heads up')} to="/plan" label={tr('Open Plan')} />
      {!rows.length && (
        <EmptyState art={<BellArt />} title={tr('All quiet')} text={tr('Bills and limits you set show up here.')}
          action={{ label: tr('Add a bill'), icon: 'plus', to: '/plan' }} className="pt-1.5 pb-3" />
      )}
      {rows.length > 0 && <ul className="mt-1 divide-y divide-pebble">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-2.5 py-3">
            <div className="flex items-center gap-3">
              <CategoryTile categoryId={r.categoryId} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span title={r.title} className="truncate text-[0.9375rem] font-black">{r.title}</span>
                <span className="truncate text-[0.8125rem] font-semibold text-muted">{r.sub}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end">
                <span className="text-[0.9375rem] font-black">{r.amount}</span>
                <span className={`text-[0.8125rem] font-extrabold ${r.late ? 'text-trend-up' : 'text-muted'}`}>{r.status}</span>
              </span>
            </div>
            {r.used > 0 && (
              <div role="img" aria-label={tr('{0}% of the limit used', r.used)} className="h-1.5 overflow-hidden rounded-full bg-pebble">
                <span className="block h-full origin-left animate-grow-x rounded-full bg-limit" style={{ width: `${r.used}%` }} />
              </div>
            )}
          </li>
        ))}
      </ul>}
    </section>
  )
}
