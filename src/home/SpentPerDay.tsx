/*
 * SpentPerDay.tsx · Home's "Spent per day" card: the last 7 days as thin bars. Light blue = within that
 * day's budget, blue = today, ink = over that day's own saved budget. The dashed line is today's budget.
 * History has its own, bigger chart (history/Charts.tsx).
 */
import { weekday } from '../budget/days.ts'
import { spentPerDay } from '../history/history.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { useStreak } from '../streak/useStreak.ts'
import { tr } from '../i18n/i18n.ts'

const DAYS = [tr('Sunday'), tr('Monday'), tr('Tuesday'), tr('Wednesday'), tr('Thursday'), tr('Friday'), tr('Saturday')]

/** The "Spent per day" card. `budget`: today's daily budget (0 = no line). */
export function SpentPerDay({ today, budget }: { today: string; budget: number }) {
  const { transactions } = useSession()
  const streakDays = useStreak().days
  const days = spentPerDay(transactions, today)
  const top = Math.max(budget, ...days.map((d) => d.spent), 1) * 1.08 // a little air above the tallest
  return (
    <section aria-labelledby="spent-title" className="flex animate-rise flex-col gap-4 rounded-[1.75rem] bg-card p-[1.375rem]">
      <div className="flex min-h-8 items-center justify-between gap-2.5">
        <h2 id="spent-title" className="text-[1.0625rem] font-black">{tr('Spent per day')}</h2>
        {budget > 0 && <span className="flex items-center gap-1.5 text-[0.8125rem] font-extrabold whitespace-nowrap text-muted"><span aria-hidden="true" className="w-[1.125rem] border-t-2 border-dashed border-current" />{tr('{0} budget', formatPeso(budget))}</span>}
      </div>
      <div>
        <div className="relative h-28">
          {budget > 0 && <span aria-hidden="true" className="absolute inset-x-0 border-t-2 border-dashed border-bar" style={{ bottom: `${(budget / top) * 100}%` }} />}
          <ul className="absolute inset-0 grid grid-cols-7">
            {days.map((d, i) => {
              const over = streakDays.get(d.day)?.status === 'over'
              const name = d.day === today ? tr('Today') : DAYS[weekday(d.day)]
              const text = over ? tr('{0}: {1}, over budget', name, formatPeso(d.spent)) : tr('{0}: {1}', name, formatPeso(d.spent))
              return (
                // The bar is absolute from the bottom: a % height in a stretched grid item breaks in iPad Safari 16.
                <li key={d.day} title={text} className="relative">
                  <span className="sr-only">{text}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-1/2 min-h-1.5 w-3.5 origin-bottom -translate-x-1/2 animate-grow-y rounded-full ${over ? 'bg-ink' : d.day === today ? 'bg-blue' : 'bg-map-1'}`}
                    style={{ height: `${(d.spent / top) * 100}%`, animationDelay: `${i * 60}ms` }}
                  />
                </li>
              )
            })}
          </ul>
        </div>
        <div aria-hidden="true" className="mt-2 grid grid-cols-7 text-center text-xs font-extrabold text-muted">
          {days.map((d) => <span key={d.day} className={d.day === today ? 'font-black text-ink' : ''}>{DAYS[weekday(d.day)].charAt(0)}</span>)}
        </div>
      </div>
    </section>
  )
}
