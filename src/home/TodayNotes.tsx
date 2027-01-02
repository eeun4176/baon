/*
 * TodayNotes.tsx · The small "i" button in the Today card's header and the list of notes it opens (money
 * problems, going over, no-class days, breaks). Blue, or red when a note is about a money problem.
 * The list lies over the card, so nothing moves. Which notes show: notes.ts.
 */
import { useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from '../ui/kit.tsx'
import { useDropdown } from '../ui/useDropdown.ts'
import type { NoteId } from './notes.ts'
import type { Today } from './useToday.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const breakDay = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' })
const BLUE = 'bg-blue-tint text-blue'
const RED = 'bg-red/10 text-trend-up'
const isMoneyProblem = (id: NoteId) => id === 'belowZero' || id === 'short'
// ::after makes the small link a full-size tap target.
const LINK = 'relative inline-block font-extrabold text-blue after:absolute after:-inset-[13px] hover:underline'

/** The button and its list, for at least one note. `peso` formats an amount, or hides it; `onSeeWhy` opens "How it's counted". */
export function TodayNotes({ notes, t, peso, onSeeWhy }: {
  notes: NoteId[]
  t: Today
  peso: (centavos: number) => string
  onSeeWhy: () => void
}) {
  const [open, setOpen, box] = useDropdown()
  const button = useRef<HTMLButtonElement>(null)

  /** Closes the list for a window. Focus goes to the button first: the link goes away, and the window gives focus back to what had it. */
  function leave() {
    button.current?.focus()
    setOpen(false)
  }

  const content: Record<NoteId, [icon: IconName, title: string, sub: ReactNode]> = {
    belowZero: ['wallet', tr('{0} below zero', peso(-t.result.inWallets)), <Link to="?add=1&mode=income" state={{ modal: true }} onClick={leave} className={LINK}>{tr('Log money in')}</Link>],
    short: ['calendar-clock', tr('{0} short', peso(-t.result.readyToSpend)), <>{tr('for plans')} · <button type="button" aria-haspopup="dialog" onClick={() => { leave(); onSeeWhy() }} className={LINK}>{tr('See why')}</button></>],
    over: ['refresh-cw', tr('It’s okay'), tr('Tomorrow’s budget adjusts')],
    dayOff: ['flame', tr('Streak is safe'), tr('Taken from next class days')],
    breakOver: ['calendar-days', tr('Spent in advance'), tr('from next class days')],
    break: ['circle-pause', tr('Streak paused'), !t.breakUntil || t.breakUntil === t.result.today ? tr('No classes today') : tr('until {0}', breakDay.format(new Date(`${t.breakUntil}T00:00:00Z`)))],
  }

  return (
    <div ref={box}>
      {/* The negative margin keeps the header as tall as its label; ::after makes the small button a full-size tap target. */}
      <button ref={button} type="button" aria-expanded={open} aria-controls="today-notes" aria-label={notes.length === 1 ? tr('1 note for today') : tr('{0} notes for today', notes.length)} onClick={() => setOpen(!open)}
        className={`relative -my-[2px] flex h-[30px] min-w-[30px] items-center justify-center gap-[4px] rounded-full text-[0.8667rem] leading-none font-black ring-current after:absolute after:-inset-[7px] hover:ring-2 lg:text-[0.9286rem] ${notes.length > 1 ? 'px-[9px]' : ''} ${open ? 'ring-2' : ''} ${notes.some(isMoneyProblem) ? RED : BLUE}`}>
        <Icon name="info" className="size-[17px] shrink-0" />{notes.length > 1 && notes.length}
      </button>
      {open && (
        <ul id="today-notes" className="absolute top-[calc(100%+10px)] right-0 z-10 flex w-[300px] max-w-full animate-rise flex-col gap-[14px] rounded-[24px] border border-pebble bg-card p-[18px] shadow-2xl">
          {notes.map((id) => {
            const [icon, title, sub] = content[id]
            return (
              <li key={id} className="flex items-center gap-[12px]">
                <span className={`grid size-[36px] shrink-0 place-items-center rounded-full ${isMoneyProblem(id) ? RED : BLUE}`}><Icon name={icon} className="size-[18px]" /></span>
                <div className="min-w-0 flex-1 leading-snug wrap-anywhere">
                  <p className="text-base font-black lg:text-[1.0714rem]">{title}</p>
                  <p className="text-[0.8667rem] font-bold text-muted lg:text-[0.9286rem]">{sub}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
