/*
 * LimitRow.tsx · One category limit on Plan. Home's "Heads up" lists the ones almost or fully used.
 * Each row: category icon + name, a heads-up chip ("Almost there", "Limit reached", "Over limit"),
 * a bar (ink once the limit is reached) and "₱100 of ₱100 this cycle · ₱0 left".
 * Kind wording: a limit is a gentle reminder, never a block · the daily budget already accounts for it.
 */
import { categoryLabel } from '../add/categories.ts'
import { formatPeso } from '../ledger/money.ts'
import type { LimitStatus } from './limits.ts'
import { CategoryIcon } from '../ui/CategoryIcon.tsx'
import { Pill } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'

/** One limit: name, chip, bar, numbers. */
export function LimitRow({ s }: { s: LimitStatus }) {
  const reached = s.spent >= s.limit
  const chip = s.level === 'over' && s.spent > s.limit ? tr('Over limit') : reached ? tr('Limit reached') : s.level === 'close' ? tr('Almost there') : null
  return (
    <div className="flex flex-col gap-2 rounded-[20px] bg-page p-4">
      <div className="flex items-center justify-between gap-2.5">
        <span className="flex min-w-0 items-center gap-2 font-black">
          <CategoryIcon categoryId={s.categoryId} className="size-[1.125rem] shrink-0" />
          <span className="truncate">{categoryLabel(s.categoryId)}</span>
        </span>
        {chip && <Pill tone="amber">{chip}</Pill>}
      </div>
      <span className="block h-2.5 overflow-hidden rounded-full bg-pebble-2" aria-hidden="true">
        <span className={`block h-full origin-left animate-grow-x rounded-full ${reached ? 'bg-ink' : 'bg-blue'}`} style={{ width: `${Math.min(100, (s.spent / s.limit) * 100)}%` }} />
      </span>
      <span className="text-[0.8125rem] font-semibold text-muted">
        {tr('{0} of {1} this cycle', formatPeso(s.spent), formatPeso(s.limit))} · {s.left >= 0 ? tr('{0} left', formatPeso(s.left)) : tr('{0} over', formatPeso(-s.left))}</span>
    </div>
  )
}
