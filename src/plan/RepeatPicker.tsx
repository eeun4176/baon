/*
 * RepeatPicker.tsx · How often a bill comes back: once, every week or every month. Each choice says what that means for
 * the date picked ("Every Fri", "Every 8th") beside a small calendar.
 */
import type { SchoolExpense } from './school.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

export type Repeat = 'once' | NonNullable<SchoolExpense['repeat']>

const say = (options: Intl.DateTimeFormatOptions, date: string) => new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...options }).format(new Date(`${date}T00:00:00Z`))

/** 1 → "1st", 12 → "12th", 22 → "22nd". */
const nth = (n: number) => n + (n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')

/** A calendar page: one day marked, two under each other (weekly), or another page behind it (monthly). */
function CalendarArt({ repeat }: { repeat: Repeat }) {
  const marked = (x: number, y: number) => x === 17 && (y === 18 || repeat === 'weekly')
  return (
    <svg viewBox="0 0 36 36" aria-hidden="true" className="shrink-0 opacity-55 transition-opacity group-aria-pressed/repeat:opacity-100 max-[21.875rem]:hidden max-sm:absolute max-sm:top-[0.4375rem] max-sm:right-2 max-sm:size-5 sm:size-9">
      {repeat === 'monthly' && <rect x="7" y="2" width="28" height="27" rx="8" className="fill-map-1" />}
      <g transform={repeat === 'monthly' ? 'translate(0 2)' : undefined}>
        <rect x="2" y="4" width="30" height="28" rx="8" strokeWidth="2" className="fill-card stroke-bar" />
        <path d="M2 12a8 8 0 0 1 8-8h14a8 8 0 0 1 8 8z" className="fill-blue" />
        {[18, 25.5].map((y) => [10, 17, 24].map((x) => <circle key={`${x} ${y}`} cx={x} cy={y} r="2.3" className={marked(x, y) ? 'fill-blue' : 'fill-bar'} />))}
      </g>
    </svg>
  )
}

/** The three choices. `date` may still be empty. */
export function RepeatPicker({ value, onChange, date }: { value: Repeat; onChange: (v: Repeat) => void; date: string }) {
  const options: [Repeat, string, string][] = [
    ['once', tr('Once'), date ? say({ month: 'short', day: 'numeric' }, date) : tr('One time')],
    ['weekly', tr('Weekly'), date ? tr('Every {0}', say({ weekday: 'short' }, date)) : tr('Every week')],
    ['monthly', tr('Monthly'), date ? tr('Every {0}', nth(Number(date.slice(8)))) : tr('Every month')],
  ]
  return (
    <div className="flex flex-col gap-[0.4375rem]">
      <span aria-hidden="true" className="text-[0.8125rem] font-extrabold text-muted max-sm:hidden">{tr('Repeats')}</span>
      <div role="group" aria-label={tr('Repeats')} className="grid grid-cols-3 gap-[0.4375rem] sm:gap-2">
        {options.map(([id, name, text]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}
            className={`group/repeat relative flex h-[3.125rem] min-w-0 items-center justify-between gap-1 rounded-[1.0625rem] pr-[0.4375rem] pl-[0.6875rem] text-left hover:brightness-98 sm:h-[3.875rem] sm:rounded-[1.25rem] sm:pr-[0.5625rem] sm:pl-3.5 ${value === id ? 'bg-blue-tint inset-ring-[2.5px] inset-ring-blue' : 'bg-page'}`}>
            <span className="flex min-w-0 flex-col text-sm leading-tight font-black whitespace-nowrap sm:text-[0.9375rem]">{name}<small className="text-xs leading-snug font-bold text-muted sm:text-[0.78125rem]">{text}</small></span>
            <CalendarArt repeat={id} />
          </button>
        ))}
      </div>
    </div>
  )
}
