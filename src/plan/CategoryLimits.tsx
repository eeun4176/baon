/*
 * CategoryLimits.tsx · Plan's category limits, the one closest to its limit first: what's left, and a bar that turns
 * orange from 80% and red at 100%. A limit is a reminder, never a block. Tapping the name changes it.
 */
import { categoryLabel } from '../add/categories.ts'
import { CategoryTile } from '../home/CategoryTile.tsx'
import { DonutArt, EmptyState } from '../home/EmptyState.tsx'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { limitStatuses } from './limits.ts'
import { SectionTitle } from './SectionTitle.tsx'
import { tr } from '../i18n/i18n.ts'

/** The section. */
export function CategoryLimits({ onAdd, onEdit }: { onAdd: () => void; onEdit: (categoryId: string) => void }) {
  const { limits, transactions } = useSession()
  const rows = limitStatuses(limits, transactions)
  return (
    <section aria-labelledby="limits-title" className="flex min-w-[min(100%,18.125rem)] flex-[1_1_15.625rem] flex-col">
      <SectionTitle id="limits-title" title={tr('Category limits')} add={tr('Add a limit')} onAdd={onAdd} />
      {rows.length ? (
        <ul className="mt-3 flex flex-col gap-2.5">
          {rows.map((r) => {
            const used = tr('{0} of {1} used', formatPeso(r.spent), formatPeso(r.limit)), full = r.spent >= r.limit
            return (
              <li key={r.categoryId} className="grid grid-cols-[2.875rem_minmax(0,1fr)] items-center gap-3.5 rounded-[1.375rem] bg-card p-[0.8125rem] pr-4 [&>span]:size-[2.875rem]">
                <CategoryTile categoryId={r.categoryId} />
                <div className="flex min-w-0 flex-col gap-[0.4375rem]">
                  <div className="flex items-baseline justify-between gap-2.5">
                    <button type="button" title={tr('Edit')} onClick={() => onEdit(r.categoryId)} className="relative min-w-0 truncate rounded-lg text-left text-[0.9375rem] font-extrabold hover:text-blue">{categoryLabel(r.categoryId)}</button>
                    <b className={`text-sm font-black whitespace-nowrap ${full ? 'text-trend-up' : ''}`}>{r.left < 0 ? tr('{0} over', formatPeso(-r.left)) : tr('{0} left', formatPeso(r.left))}</b>
                  </div>
                  <span role="img" aria-label={used} title={used} className="block h-2 overflow-hidden rounded-full bg-pebble">
                    <span style={{ width: `${Math.min(100, (r.spent / r.limit) * 100)}%` }} className={`block h-full origin-left animate-grow-x rounded-full ${full ? 'bg-trend-up' : r.level === 'close' ? 'bg-limit' : 'bg-blue'}`} />
                  </span>
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <EmptyState row art={<DonutArt />} title={tr('No limits yet')} text={tr('A gentle reminder, never a block.')} action={{ label: tr('Set a limit'), icon: 'plus', onClick: onAdd }} className="pt-2.5 [&>svg]:w-[5.25rem]" />
      )}
    </section>
  )
}
