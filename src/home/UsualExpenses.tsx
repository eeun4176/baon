/*
 * UsualExpenses.tsx · Home's "Usual expenses" card: where the last 7 days' spending went, as a donut
 * (top 4 categories + Others) with a list, and the top category in words (opens History → Charts).
 * Tapping a row shows its amount in the donut and grays out the other slices; tapping it again shows the total.
 * The center uses the short amount (₱123.5K) so big totals fit.
 */
import { useState } from 'react'
import { Link } from 'react-router'
import { manilaDate } from '../budget/days.ts'
import { formatPeso, formatPesoShort } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { DonutArt, EmptyState } from './EmptyState.tsx'
import { topSpending, usualExpenses } from './savings.ts'
import { tr } from '../i18n/i18n.ts'

// Slice colors, biggest first (tokens, so dark mode works); "Others" is always the last, gray one.
const COLORS = ['var(--color-blue)', 'var(--color-map-2)', 'var(--color-ink)', 'var(--color-chart-amber)', 'var(--color-bar)']

/** "50%", or "<1%" for a sliver that rounds to 0 (it's still there). */
const pct = (n: number) => (n === 0 ? '<1%' : `${n}%`)

const ROUND = 3 // corner radius of a slice, drawn as a stroke around it
const OUTER = 58 - ROUND
const INNER = 38 + ROUND
const GAP = 2.4
const MIN_DEGREES = 11 // so a tiny slice stays visible; the biggest one gives up the difference

/** SVG paths of the donut's slices (120 × 120) for amounts sorted biggest first. */
function slicePaths(amounts: number[]): string[] {
  const total = amounts.reduce((a, b) => a + b, 0)
  const degrees = amounts.map((a) => Math.max((a / total) * 360, MIN_DEGREES))
  degrees[0] -= degrees.reduce((a, b) => a + b, 0) - 360
  const at = (radius: number, angle: number) => `${60 + radius * Math.cos((angle * Math.PI) / 180)} ${60 + radius * Math.sin((angle * Math.PI) / 180)}`
  /** Start and end angle at a radius, leaving room for the round corners and the gap. */
  const edges = (radius: number, start: number, size: number) => {
    const pad = Math.min((((ROUND + GAP / 2) / radius) * 180) / Math.PI, size / 2)
    return [start + pad, start + size - pad]
  }
  return degrees.map((size, i) => {
    const start = -90 + degrees.slice(0, i).reduce((a, b) => a + b, 0)
    const [o1, o2] = edges(OUTER, start, size)
    const [i1, i2] = edges(INNER, start, size)
    const big = o2 - o1 > 180 ? 1 : 0
    return `M${at(OUTER, o1)}A${OUTER} ${OUTER} 0 ${big} 1 ${at(OUTER, o2)}L${at(INNER, i2)}A${INNER} ${INNER} 0 ${big} 0 ${at(INNER, i1)}Z`
  })
}

/** The Usual expenses card. */
export function UsualExpenses() {
  const { transactions } = useSession()
  const [picked, setPicked] = useState<string | null>(null) // a row's id
  const today = manilaDate()
  const { total, rows } = usualExpenses(transactions, today)
  const top = topSpending(transactions, today)
  const sel = rows.find((r) => r.id === picked) // none if its spending is gone from the list
  const color = (i: number) => (rows[i].id === 'rest' ? COLORS[4] : COLORS[i])
  const sliceColor = (i: number) => (!sel || sel === rows[i] ? color(i) : 'var(--color-pebble)')
  const paths = rows.length > 1 ? slicePaths(rows.map((r) => r.spent)) : []

  return (
    <section aria-labelledby="usual-title" className="flex animate-rise flex-col gap-4 rounded-[1.75rem] bg-card p-[1.375rem]">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-blue-tint text-blue" aria-hidden="true"><Icon name="pie" className="size-5" /></span>
        <h2 id="usual-title" className="min-w-0 flex-1 text-[1.0625rem] leading-tight font-black">{tr('Usual expenses')}</h2>
        <span className="inline-flex h-7 items-center rounded-full bg-page px-2.5 text-xs font-extrabold whitespace-nowrap">{tr('Last 7 days')}</span>
      </div>

      {top ? (
        <>
          <div className="flex items-center gap-3">
            <div role="img" aria-label={tr('{0} spent in the last 7 days', formatPeso(total))} className="relative size-[7.75rem] shrink-0">
              <svg viewBox="0 0 120 120" aria-hidden="true" className="size-full" strokeLinejoin="round">
                {paths.length ? paths.map((d, i) => <path key={rows[i].id} d={d} fill={sliceColor(i)} stroke={sliceColor(i)} strokeWidth={2 * ROUND} />) : <circle cx="60" cy="60" r="48" fill="none" stroke={color(0)} strokeWidth="20" />}
              </svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center text-[0.6875rem] font-semibold text-muted">
                <span title={formatPeso(sel ? sel.spent : total)} className="text-lg leading-tight font-black tracking-[-0.02em] text-ink">{formatPesoShort(sel ? sel.spent : total)}</span>
                <span className="max-w-[60%] truncate">{sel ? sel.label : tr('last 7 days')}</span></span>
            </div>
            <ul className="flex min-w-0 flex-1 flex-col text-sm font-extrabold">
              {rows.map((r, i) => (
                <li key={r.id}>
                  <button type="button" aria-pressed={sel === r} onClick={() => setPicked(sel === r ? null : r.id)}
                    className={`flex min-h-12 w-full items-center gap-2 rounded-xl px-2 text-left lg:min-h-8 ${sel === r ? 'bg-page' : 'hover:bg-page'}`}>
                    <span aria-hidden="true" className="size-2.5 shrink-0 rounded-[3px]" style={{ background: color(i) }} />
                    <span className="min-w-0 flex-1 truncate">{r.label}</span>
                    <span className="sr-only">{formatPeso(r.spent)}</span>
                    <span className="font-black">{pct(r.percent)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <Link to="/history?view=charts" className="inline-flex min-h-12 items-center gap-1 self-start text-sm font-black hover:underline lg:min-h-6">
            {tr('{0} took {1} ({2}%)', top.label, formatPeso(top.spent), top.percent)}<Icon name="chevron-right" className="size-4 shrink-0 text-blue" /></Link>
        </>
      ) : transactions.some((x) => x.kind === 'expense') ? (
        <p className="text-sm font-semibold text-muted">{tr('Nothing spent in the last 7 days.')}</p>
      ) : (
        <EmptyState row art={<DonutArt />} title={tr('Nothing to compare yet')} text={tr('After a few entries, you’ll see where your baon goes.')} />
      )}
    </section>
  )
}
