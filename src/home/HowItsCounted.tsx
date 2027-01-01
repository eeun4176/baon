/*
 * HowItsCounted.tsx · The "How it's counted" pop-up, opened from Home's Today card: today's number, the
 * spending wallets and what's held back (a tap opens one and closes the other), what's ready to spend, and
 * today and the next 4 days, one of them open with what it gets. Phones: a sheet from the bottom. Above 500px: a centered window.
 * Not ui/Modal.tsx: every way out here is the dialog's own close(), which gives focus back to the button.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Allowance } from '../budget/allowance.ts'
import { weekday } from '../budget/days.ts'
import { balances } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon, type IconName } from '../ui/kit.tsx'
import { countToday, daysLeft, fit, heldList } from './howCounted.ts'
import type { Today } from './useToday.ts'
import { isHidden, MASK } from './walletPrefs.ts'
import { tr } from '../i18n/i18n.ts'

const DAYS = [tr('Sun'), tr('Mon'), tr('Tue'), tr('Wed'), tr('Thu'), tr('Fri'), tr('Sat')]

/** A row with an amount that opens to show its lines. Without `lines` it only shows the amount. */
function Row({ id, icon, name, amount, lines, open, onToggle }: {
  id: string
  icon: IconName
  name: string
  amount: string
  lines: [name: string, amount: string][]
  open: boolean
  onToggle: () => void
}) {
  const none = !lines.length
  const shown = open && !none // a sync can remove the last line while it's open
  return (
    <>
      <button type="button" aria-expanded={shown} aria-controls={id} aria-disabled={none} onClick={() => !none && onToggle()} className="flex min-h-15 w-full shrink-0 items-center gap-3.5 rounded-[1.125rem] text-left aria-disabled:transform-none">
        <span className="grid size-11 shrink-0 place-items-center rounded-[0.9375rem] bg-pebble"><Icon name={icon} className="size-[1.3125rem]" /></span>
        <span className="min-w-0 flex-1 font-extrabold">{name}</span>
        <span className="text-lg font-black tracking-[-0.02em] whitespace-nowrap">{amount}</span>
        {!none && <Icon name="chevron-down" className={`size-4.5 shrink-0 text-muted transition-transform duration-200 ${shown ? 'rotate-180' : ''}`} />}
      </button>
      {shown && (
        <div id={id} className="flex animate-rise flex-col gap-[0.5625rem] pt-0.5 pr-8 pb-3.5 pl-14.5 text-sm font-bold text-muted">
          {lines.map(([line, value], i) => (
            <span key={i} className="flex justify-between gap-3"><span className="min-w-0 wrap-anywhere">{line}</span><span className="whitespace-nowrap">{value}</span></span>
          ))}
        </div>
      )}
    </>
  )
}

/** Today and the next days (daysLeft) in one row: one open with its amount (today at first), the others narrow. */
function DayTiles({ today, allowance, left, next }: { today: string; allowance: Allowance; left: string; next: string }) {
  const [picked, setPicked] = useState('')
  const days = daysLeft(today, allowance)
  const openDay = days.some((d) => d.day === picked) ? picked : today

  return (
    <div role="group" aria-label={tr('Next days')} className="flex shrink-0 gap-[0.3125rem] min-[501px]:gap-[0.4375rem]">
      {days.map(({ day, hasClass }) => {
        const isToday = day === today
        const open = day === openDay
        const name = DAYS[weekday(day)], date = Number(day.slice(8))
        const value = !hasClass ? tr('No class') : isToday ? left : next
        return (
          <button key={day} type="button" aria-pressed={open} onClick={() => setPicked(day)}
            aria-label={isToday ? tr('Today, {0} {1}: {2}', name, date, value) : tr('{0} {1}: {2}', name, date, value)}
            className={`flex h-17 flex-col items-center justify-center gap-[0.3125rem] rounded-[1.0625rem] whitespace-nowrap min-[501px]:h-18.5 min-[501px]:rounded-[1.25rem] ${open ? 'min-w-[5.75rem] flex-[1_0_auto] px-3 min-[501px]:min-w-[6.5rem] min-[501px]:px-4' : 'min-w-[30px] flex-[0_1_3.875rem]'} ${!hasClass ? 'bg-pebble text-muted' : isToday ? 'bg-blue text-white' : 'bg-blue-tint text-blue'}`}>
            <span className="text-[0.78125rem] font-extrabold">{open && isToday ? tr('Today') : name}</span>
            <span className={`leading-[1.1] font-black tracking-[-0.02em] ${open ? 'animate-pop text-[1.1875rem] min-[501px]:text-[1.375rem]' : 'text-[1.0625rem] min-[501px]:text-[1.1875rem]'}`}>{open ? value : date}</span>
          </button>
        )
      })}
    </div>
  )
}

/** The pop-up. `amount` and `word` are the Today card's own ("₱128", "left today"); `peso` formats an amount, or hides it. */
export function HowItsCounted({ t, amount, word, peso, onClose }: {
  t: Today
  amount: number
  word: ReactNode
  peso: (centavos: number) => string
  onClose: () => void
}) {
  const { wallets, walletPrefs, transactions, schoolExpenses } = useSession()
  const dialog = useRef<HTMLDialogElement>(null)
  const opened = useRef(false)
  const onBackdrop = useRef(false) // the press began and ended outside the window: a drag across its edge doesn't close it
  const [openRow, setOpenRow] = useState('')
  useEffect(() => {
    dialog.current?.showModal()
    dialog.current?.focus({ preventScroll: true }) // not the X
    const timer = setTimeout(() => { opened.current = true }, 300) // the second tap of a double tap lands on the backdrop
    return () => clearTimeout(timer)
  }, [])
  const toggle = (id: string) => setOpenRow(openRow === id ? '' : id)
  const close = () => dialog.current?.close()

  const r = t.result
  const c = countToday(r, t.budgetDays)
  const held = r.setAside + r.owed + r.forLater
  const balance = balances(wallets, transactions)
  const number = peso(amount).slice(1).trim()

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={tr('How it’s counted')}
      onClose={onClose}
      onPointerDown={(e) => { onBackdrop.current = opened.current && e.target === dialog.current }}
      onPointerUp={(e) => { if (e.target !== dialog.current) onBackdrop.current = false }}
      onClick={(e) => e.target === dialog.current && onBackdrop.current && close()}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-clip border-0 bg-transparent p-0 text-ink outline-none open:flex min-[501px]:overflow-y-auto min-[501px]:px-4 min-[501px]:py-8"
    >
      <div className="mt-auto flex max-h-[calc(100dvh-3rem)] w-full animate-sheet flex-col overflow-y-auto overscroll-contain rounded-t-[2rem] bg-card px-4.5 pt-4.5 pb-[max(env(safe-area-inset-bottom),1.375rem)] shadow-2xl [scrollbar-width:none] min-[501px]:m-auto min-[501px]:max-h-none min-[501px]:max-w-[30rem] min-[501px]:animate-dialog min-[501px]:overflow-visible min-[501px]:rounded-[2.25rem] min-[501px]:px-7 min-[501px]:pt-6.5 min-[501px]:pb-7 **:focus-visible:outline-3 **:focus-visible:outline-offset-2 **:focus-visible:outline-blue">
        <div className="flex shrink-0 items-center justify-between gap-3">
          <h2 className="text-xl leading-[1.2] font-black tracking-[-0.02em] min-[501px]:text-[1.375rem]">{tr('How it’s counted')}</h2>
          {/* ::after makes the smaller phone button a full-size tap target. */}
          <button type="button" onClick={close} aria-label={tr('Close')} title={tr('Close (Esc)')} className="relative grid size-10 shrink-0 place-items-center rounded-full bg-pebble after:absolute after:-inset-1 hover:bg-pebble-2 min-[501px]:size-11">
            <Icon name="x" className="size-5" />
          </button>
        </div>

        <div className="@container flex shrink-0 flex-col gap-1.5 pt-3 pb-5.5 min-[501px]:pt-4 min-[501px]:pb-6.5">
          <p className="flex items-baseline gap-[0.3125rem] font-black tracking-[-0.045em] whitespace-nowrap">
            <span className="text-[2rem] text-muted/80">₱</span>
            <span style={{ '--em': fit(number) } as CSSProperties} className="text-[min(4.125rem,calc((100cqw-9.375rem)/var(--em)))] leading-[0.95] min-[501px]:text-[min(4.75rem,calc((100cqw-9.375rem)/var(--em)))]">{number}</span>
            <span className={`ml-[0.3125rem] text-xl tracking-[-0.01em] ${r.isClassDay && c.left < 0 ? 'text-trend-up' : ''}`}>{word}</span>
          </p>
          <p className="text-[0.9375rem] leading-[1.4] font-bold text-muted">{r.isClassDay ? tr('{0} spent of {1}', peso(Math.max(0, r.spentToday)), peso(c.perDay)) : tr('No class today')}</p>
        </div>

        <Row id="how-wallets" icon="wallet" name={tr('Spending wallets')} amount={peso(r.inWallets)} open={openRow === 'wallets'} onToggle={() => toggle('wallets')}
          lines={[...t.spendingWallets.map((w): [string, string] => [w.name, isHidden(walletPrefs, w.id) ? MASK : formatPeso(balance.get(w.id) ?? 0)]), [tr('Savings'), tr('Not counted')]]} />
        <Row id="how-held" icon="lock" name={tr('Held back')} amount={held ? `− ${peso(held)}` : peso(0)} open={openRow === 'held'} onToggle={() => toggle('held')}
          lines={heldList(schoolExpenses, transactions, r.forLater).map((line) => [line.name, peso(line.amount)])} />

        <p className="mt-2 flex shrink-0 items-baseline justify-between gap-3 border-t-2 border-pebble pt-5 pb-3.5 font-black">
          <span>{tr('Ready to spend')}</span><span className="text-xl tracking-[-0.02em] whitespace-nowrap text-blue">{peso(c.ready)}</span>
        </p>
        <DayTiles today={r.today} allowance={t.allowance} left={peso(Math.max(0, c.left))} next={peso(c.nextDays)} />
      </div>
    </dialog>
  )
}
