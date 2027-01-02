/*
 * SpentPerDay.tsx · Home's "Spent per day" card: the average of the last 7 days beside 7 slim bars. A full
 * bar is that day's whole budget: light blue = within it, blue = today, ink = over it. Pointing at, focusing
 * or tapping a day shows that day instead of the average. Amounts are what was really spent; the bars leave out
 * money that was set aside before paying, so a planned bill doesn't look like overspending. History has its own, bigger chart (history/Charts.tsx).
 */
import { useMemo, useState, type CSSProperties } from 'react'
import { weekday } from '../budget/days.ts'
import { spentPerDay } from '../history/history.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { countToday, dayBar, dayBudgets, fit } from './howCounted.ts'
import type { Today } from './useToday.ts'
import { tr } from '../i18n/i18n.ts'

const DAYS = [tr('Sunday'), tr('Monday'), tr('Tuesday'), tr('Wednesday'), tr('Thursday'), tr('Friday'), tr('Saturday')]

/** The "Spent per day" card. */
export function SpentPerDay({ t }: { t: Today }) {
  const { transactions, snapshots } = useSession()
  const [picked, setPicked] = useState<number | null>(null)
  const r = t.result
  const dailyBudget = r.isClassDay ? r.dailyBudget : countToday(r, t.budgetDays).nextDays
  const spentDays = useMemo(() => { // pointing at a day renders again
    const counted = spentPerDay(t.budgetTransactions, r.today)
    return spentPerDay(transactions, r.today).map((d, i) => ({ ...d, counted: counted[i].spent }))
  }, [transactions, t.budgetTransactions, r.today])
  const days = dayBudgets(spentDays, snapshots, r, dailyBudget).map((d) => {
    const { overBy, height } = dayBar(d, dailyBudget)
    const name = d.day === r.today ? tr('Today') : DAYS[weekday(d.day)]
    const spent = formatPeso(d.spent)
    const label = overBy ? tr('{0}: {1}, {2} over budget', name, spent, formatPeso(overBy)) : d.planned && d.counted === d.spent ? tr('{0}: {1} of {2}', name, spent, formatPeso(d.budget)) : tr('{0}: {1}', name, spent)
    return { ...d, overBy, height, name, label }
  })
  const total = days.reduce((sum, d) => sum + d.spent, 0)
  const day = picked === null ? undefined : days[picked]
  const number = formatPeso(day ? day.spent : Math.round(total / days.length / 100) * 100)
  const noDayLeft = !r.isClassDay && !t.budgetDays.length // a day off right before the allowance: there is no daily budget to name
  const average = noDayLeft ? tr('a day') : tr('of {0} a day', formatPeso(dailyBudget))
  const caption = day ? (day.overBy ? tr('{0} over', formatPeso(day.overBy)) : day.name) : total ? average : tr('Nothing yet')

  return (
    <section aria-labelledby="spent-title" className="flex animate-rise flex-col gap-3.5 rounded-[1.75rem] bg-card p-[1.375rem]">
      <h2 id="spent-title" className="text-[1.0625rem] leading-[1.2] font-black tracking-[-0.01em]">{tr('Spent per day')}</h2>
      <div className="flex items-center gap-3">
        {/* --em: any amount is shown in full, never cut. */}
        <div aria-live="polite" className="@container flex min-w-0 flex-1 flex-col gap-[0.3125rem] whitespace-nowrap">
          <span style={{ '--em': fit(number) } as CSSProperties} className={`text-[min(2.5rem,calc(100cqw/var(--em)))] leading-none font-black tracking-[-0.04em] ${total ? '' : 'text-muted'}`}>{number}</span>
          <span style={{ '--em': fit(caption) } as CSSProperties} className={`text-[min(0.875rem,calc(100cqw/var(--em)))] font-extrabold ${day?.overBy ? 'text-trend-up' : 'text-muted'}`}>{caption}</span>
        </div>
        <div role="group" aria-label={tr('Last 7 days')} className="-mr-[5px] flex shrink-0">
          {days.map((d, i) => {
            const isToday = d.day === r.today
            const pick = () => setPicked(i)
            const unpick = () => setPicked(null)
            return (
              <button key={d.day} type="button" aria-label={d.label} title={d.label} onMouseEnter={pick} onFocus={pick} onClick={pick} onMouseLeave={unpick} onBlur={unpick}
                className={`flex w-[24px] flex-col items-center gap-2 rounded-[0.625rem] text-xs ${isToday ? 'font-black' : 'font-extrabold'} ${isToday || picked === i ? 'text-ink' : 'text-muted'}`}>
                <span className={`relative block h-22 w-3.5 overflow-hidden rounded-full bg-pebble transition-opacity duration-[180ms] ${day && picked !== i ? 'opacity-40' : ''}`}>
                  {d.spent > 0 && <span className={`absolute inset-x-0 bottom-0 min-h-3.5 origin-bottom animate-grow-y rounded-full motion-reduce:animate-none ${d.overBy ? 'bg-ink' : isToday ? 'bg-blue' : 'bg-map-2'}`} style={{ height: `${d.height}%`, animationDelay: `${i * 60}ms` }} />}
                </span>
                <span aria-hidden="true">{DAYS[weekday(d.day)].charAt(0)}</span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
