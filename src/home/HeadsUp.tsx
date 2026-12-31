/*
 * HeadsUp.tsx · Home's "Heads up" card: what needs attention now. Hidden when there's nothing.
 *   - school expenses and repeating items (load promo, subscription, rent) due within 3 days or
 *     overdue, and not paid yet
 *   - category limits that are almost or fully used (80% and up)
 * Plan has the full lists.
 */
import { useId } from 'react'
import { Link } from 'react-router'
import { categoryLabel } from '../add/categories.ts'
import { daysBetween } from '../budget/days.ts'
import { formatPeso } from '../ledger/money.ts'
import { limitStatuses } from '../plan/limits.ts'
import { dueSoon } from '../plan/school.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'

/** "Today", "Tomorrow", "In 3 days", "1 day late" or "2 days late". */
function whenDue(dueDate: string, today: string): string {
  const days = daysBetween(today, dueDate)
  if (days === 0) return tr('Today')
  if (days === 1) return tr('Tomorrow')
  if (days === -1) return tr('1 day late')
  return days > 0 ? tr('In {0} days', days) : tr('{0} days late', -days)
}

/** The "Heads up" card: up to 3 due items, then up to 2 limits (nothing when all is well). */
export function HeadsUp({ today, className = '' }: { today: string; className?: string }) {
  const { schoolExpenses, limits, transactions } = useSession()
  const id = useId() // Home renders this card twice (phone / desktop spot), so ids must differ
  const items = dueSoon(schoolExpenses, transactions, today).slice(0, 3)
  const nearLimits = limitStatuses(limits, transactions).filter((s) => s.level !== 'ok').slice(0, 2)
  if (!items.length && !nearLimits.length) return null
  const row = 'flex min-h-12 items-center justify-between gap-3'
  return (
    <section aria-labelledby={id} className={`animate-rise rounded-[26px] bg-card p-[1.125rem] lg:rounded-[32px] lg:p-6 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="flex items-center gap-2 text-base font-black lg:text-lg">
          <Icon name="info" className="size-5 text-blue" />{tr('Heads up')}</h2>
        <Link to="/plan" className="text-[0.8125rem] font-extrabold text-blue hover:underline lg:text-sm">{tr('Open Plan')}</Link>
      </div>
      <ul className="mt-2 divide-y divide-page">
        {items.map((i) => (
          <li key={i.id} className={row}>
            <span className="min-w-0 truncate font-black">{i.title}</span>
            <span className="shrink-0 text-sm font-extrabold">
              <span className={i.dueDate < today ? 'text-trend-up' : 'text-muted'}>{whenDue(i.dueDate, today)}</span> · {formatPeso(i.estimatedCentavos)}</span>
          </li>
        ))}
        {nearLimits.map((s) => (
          <li key={s.categoryId} className={row}>
            <span className="min-w-0 truncate font-black">{tr('{0} limit', categoryLabel(s.categoryId))}</span>
            <span className="shrink-0 text-sm font-extrabold">
              {s.left >= 0 ? tr('{0} left', formatPeso(s.left)) : tr('{0} over', formatPeso(-s.left))} <span className="text-muted">· {tr('of {0}', formatPeso(s.limit))}</span></span>
          </li>
        ))}
      </ul>
    </section>
  )
}
