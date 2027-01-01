/*
 * SavingsCard.tsx · Home's "Ipon cast": about how much the student could save in a month, and by 6 months
 * from now, if they keep spending like the last 4 weeks. The line is straight because the estimate is the
 * same amount every month. Hovering plays it again. Before the very first entry, it invites them to start
 * saving. The math is in savings.ts.
 */
import { useState } from 'react'
import { addMonth } from '../budget/days.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { useStreak } from '../streak/useStreak.ts'
import { EmptyState, SproutArt } from './EmptyState.tsx'
import { PanelTitle } from './PanelTitle.tsx'
import { iponOutlook, MIN_DAYS } from './savings.ts'
import type { Today } from './useToday.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const monthName = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'long' })

/** "June": the month 6 months after `today`. */
function inSixMonths(today: string): string {
  let day = today
  for (let i = 0; i < 6; i++) day = addMonth(day)
  return monthName.format(new Date(`${day}T00:00:00Z`))
}

/** Ipon cast card. */
export function SavingsCard({ t }: { t: Today }) {
  const [play, setPlay] = useState(0) // a new key restarts the drawing
  const { transactions } = useSession()
  const o = iponOutlook(useStreak().days, t.allowance, t.result.today)
  const month = inSixMonths(t.result.today)
  const less = formatPeso(2000 * o.daysPerMonth)

  return (
    <section aria-labelledby="ipon-title" onMouseEnter={() => setPlay((n) => n + 1)} className="flex animate-rise flex-col gap-2.5 rounded-[1.75rem] bg-card p-[1.375rem]">
      <PanelTitle id="ipon-title" title={tr('Ipon cast')} to="/plan" label={tr('Open savings goals in Plan')} />
      {!transactions.length ? (
        <EmptyState art={<SproutArt />} title={tr('Plant your first ipon')} text={tr('₱20 a day becomes ₱600 a month.')}
          action={{ label: tr('Start saving'), icon: 'piggy', to: '/plan' }} className="pt-1 pb-1.5" />
      ) : o.count < MIN_DAYS ? (
        <p className="text-sm font-semibold text-muted">{MIN_DAYS - o.count === 1 ? tr('Log 1 more class day to see this.') : tr('Log {0} more class days to see this.', MIN_DAYS - o.count)}</p>
      ) : o.perDay <= 0 ? (
        <p className="text-sm font-semibold">
          {o.over ? tr('Over budget lately. ₱20 less a day saves about {0} a month.', less) : tr('Right on budget. ₱20 less a day saves about {0} a month.', less)}</p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-1.5 font-black">
            <span className="text-[2.5rem] leading-none tracking-[-0.03em] text-blue">{formatPeso(o.perMonth)}</span> {tr('a month')}</p>
          <div key={play} role="img" aria-label={tr('Your savings could grow by {0} by {1}', formatPeso(o.sixMonths), month)} className="relative mt-1.5">
            <svg viewBox="0 0 292 120" aria-hidden="true" className="block w-full overflow-visible" fill="none">
              <defs>
                <linearGradient id="ipon-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--color-blue)" stopOpacity="0.34" />
                  <stop offset="1" stopColor="var(--color-blue)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d="M0 27H292M0 65H292M0 103H292" stroke="var(--color-pebble-2)" strokeWidth="1.5" strokeDasharray="5 6" />
              <path className="ipon-area" fill="url(#ipon-fill)" d="M5 98L277 10V118H5Z" />
              <path className="ipon-line" pathLength="1" d="M5 98L277 10" stroke="var(--color-blue)" strokeWidth="4" strokeLinecap="round" />
            </svg>
            <span className="ipon-dot absolute top-[8.33%] left-[94.86%] size-0">
              <span className="ipon-pulse absolute -top-[7px] -left-[7px] size-3.5 rounded-full bg-blue" />
              <span className="absolute -top-[9px] -left-[9px] size-[18px] rounded-full border-4 border-card bg-blue" />
            </span>
          </div>
          <p className="flex justify-between gap-2.5 text-[0.8125rem] font-extrabold text-muted">
            <span>{tr('Now')}</span>
            <span>{month} · <span className="font-black text-ink">{formatPeso(o.sixMonths)}</span></span>
          </p>
        </>
      )}
    </section>
  )
}
