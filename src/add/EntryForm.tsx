/*
 * EntryForm.tsx · The window and the layout shared by Add entry, every tab of Add to Plan, Pay and Edit wallet. Top to
 * bottom: close, tabs and the calculator button; the amount; its wallet; the form's own fields; the calculator; Save.
 * Phones: a sheet where only the fields scroll, so the amount, the keys and Save stay in place. Wider: the calculator
 * opens beside the form, or under the wallet where there's no room beside it.
 */
import type { FormEvent, ReactNode, RefObject } from 'react'
import { hasBadDate } from '../plan/useSave.ts'
import { Icon, type IconName } from '../ui/kit.tsx'
import { Sheet } from '../ui/Sheet.tsx'
import { AmountDisplay } from './AmountDisplay.tsx'
import { Calculator } from './Calculator.tsx'
import type { Amount } from './useAmount.ts'
import type { CalculatorState } from './useCalculator.ts'
import { tr } from '../i18n/i18n.ts'

/** A round button of the top row. ::before makes the smaller phone one easy to tap. */
function RoundButton({ label, title, icon, pressed, onClick, className = '' }: { label: string; title: string; icon: IconName; pressed?: boolean; onClick: () => void; className?: string }) {
  return (
    <button type="button" aria-label={label} title={title} aria-pressed={pressed} onClick={onClick}
      className={`relative size-[2.625rem] shrink-0 place-items-center rounded-full before:absolute before:-inset-1 hover:brightness-97 max-[21.875rem]:size-[2.375rem] sm:size-11 ${pressed ? 'bg-blue-tint text-blue' : 'bg-page'} ${className || 'grid'}`}>
      <Icon name={icon} className="size-5" />
    </button>
  )
}

/** The pill of tabs in the top row. `many`: five of them, sharing the width. */
export function EntryTabs<T extends string>({ options, value, onChange, label, many = false }: { options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void; label: string; many?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={`flex min-w-0 rounded-full bg-page p-1 max-[21.875rem]:p-[0.1875rem] ${many ? 'max-sm:flex-1' : ''}`}>
      {options.map(([id, text]) => (
        <button key={id} type="button" role="tab" aria-selected={value === id} onClick={() => onChange(id)}
          className={`relative h-9 rounded-full font-extrabold whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-1 sm:h-[2.375rem] sm:px-[1.0625rem] sm:text-[0.9375rem] ${many ? 'px-0.5 text-[0.8125rem] max-[21.875rem]:px-0 max-[21.875rem]:text-[0.71875rem] max-sm:flex-auto' : 'px-[0.8125rem] text-sm max-[21.875rem]:px-[0.5625rem] max-[21.875rem]:text-[0.8125rem]'} ${value === id ? 'bg-card font-black shadow-sm' : 'text-muted hover:text-ink'}`}>
          {text}</button>
      ))}
    </div>
  )
}

/** The window. `calculator`: none for a form without an amount to type; `top`: the tabs, or the title of the record being changed. */
export function EntrySheet({ dialog, label, onClose, calculator, top, children }: { dialog: RefObject<HTMLDialogElement | null>; label: string; onClose: () => void; calculator?: CalculatorState; top: ReactNode; children: ReactNode }) {
  const title = (on: boolean) => (on ? tr('Hide calculator') : tr('Show calculator'))
  // A wallet's card with the keys under it is too tall for a low tablet window: then the whole window scrolls (see Sheet).
  const open = calculator?.open ? 'min-[51.5rem]:max-w-[55rem] sm:[@media(max-width:51.49rem)_and_(max-height:50rem)]:has-[article]:max-h-none!' : ''
  return (
    <Sheet ref={dialog} label={label} onClose={onClose} className={`sm:max-w-[33.75rem] sm:overflow-visible sm:px-6 sm:pt-5 sm:pb-6 ${open}`}>
      <div className="flex shrink-0 items-center justify-between gap-2 max-[21.875rem]:gap-[0.3125rem] sm:gap-3">
        <RoundButton label={tr('Close')} title={tr('Close (Esc)')} icon="x" onClick={onClose} />
        {typeof top === 'string' ? <h2 className="min-w-0 truncate text-center text-[1.0625rem] font-black tracking-[-0.015em] sm:text-[1.1875rem]">{top}</h2> : top}
        {calculator ? (
          <>
            <RoundButton label={tr('Calculator')} title={title(calculator.open)} icon="calculator" pressed={calculator.open} onClick={calculator.toggle} className="hidden sm:grid" />
            <RoundButton label={tr('Calculator')} title={title(calculator.pad)} icon="calculator" pressed={calculator.pad} onClick={calculator.togglePad} className="grid sm:hidden" />
          </>
        ) : <span className="size-[2.625rem] sm:size-11" />}
      </div>
      {children}
    </Sheet>
  )
}

/** What a window gives its form. The amount stays when the student switches tabs. */
export interface Frame {
  amount: Amount
  calculator: CalculatorState
  busy: boolean
  error: string
  setError: (error: string) => void
}

/**
 * The form. `question`: what the amount is, for screen readers; `note`: the line above it; `wallet`: the picker under it;
 * `card`: a wallet's card in place of the amount and its wallet (phones then show either the keys or the fields);
 * `beside`: a round button left of Save; `action`: the text of Save; `ready`: everything is filled in (Save looks faded
 * until then, but still answers a tap by saying what's missing); `ask`: a question that takes Save's place on phones, and
 * everywhere with a `card`; `onSubmit` runs once the amount and dates are fine.
 */
export function EntryForm({ amount, calculator, busy, error, setError, question = '', note, wallet, card, beside, action, ready, ask, onSubmit, onDelete, children }: Frame & {
  question?: string
  note?: string
  wallet?: ReactNode
  card?: ReactNode
  beside?: ReactNode
  action: string
  ready: boolean
  ask?: ReactNode
  onSubmit: () => unknown
  onDelete?: () => unknown
  children: ReactNode
}) {
  const asking = !!ask && !error
  const away = asking ? (card ? 'hidden' : 'max-sm:hidden') : '' // where a question takes Save's place

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (amount.broken) return setError(amount.broken)
    if (hasBadDate(e.currentTarget)) return setError(tr('Check the date.'))
    return onSubmit()
  }

  return (
    <form onSubmit={submit} noValidate
      className={`flex min-h-0 flex-col sm:grid sm:grid-cols-[minmax(0,1fr)] sm:grid-rows-[auto_auto_auto_minmax(3.5rem,1fr)_auto] ${calculator.open ? 'min-[51.5rem]:grid-cols-[minmax(0,30.75rem)_minmax(0,1fr)] min-[51.5rem]:grid-rows-[auto_auto_minmax(3.5rem,1fr)_auto] min-[51.5rem]:gap-x-6' : ''}`}>
      {card ?? <AmountDisplay amount={amount} question={question} note={note} onTap={calculator.showPad} />}

      {/* Above the fields, so the open list isn't under them. */}
      {!card && <div className="shrink-0 pb-[clamp(0.5rem,1.5dvh,0.875rem)] sm:relative sm:z-10 sm:pb-6">{wallet}</div>}

      {/* Phones: the only part that scrolls. Negative margins: room for the focus rings, which scrolling would cut off.
          Wider: a list opened in here may stick out of it. */}
      <div className={`-mx-4 flex min-h-[3.375rem] flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 pt-[0.1875rem] pb-3.5 [scrollbar-width:none] *:shrink-0 sm:-mx-1 sm:-mt-1 sm:min-h-0 sm:gap-4 sm:px-1 sm:pt-1 sm:pb-1 sm:row-start-4 sm:has-aria-expanded:overflow-visible ${card && calculator.pad && !asking ? 'max-sm:hidden' : ''} ${calculator.open ? 'min-[51.5rem]:row-start-3' : ''}`}>
        {children}
      </div>

      {/* Phones: hides while typing text but keeps its room, which the phone's own keyboard covers. Removing it would
          slide the sheet down in the middle of a tap on Save. It gives its room to a question. */}
      <div className={`relative shrink-0 before:pointer-events-none before:absolute before:-inset-x-4 before:bottom-full before:h-3.5 before:bg-linear-to-t before:from-card before:to-transparent group-has-[[data-typing]:focus]:max-sm:invisible sm:before:hidden sm:row-start-3 ${calculator.pad && !asking ? 'max-sm:animate-rise' : 'max-sm:hidden'} ${calculator.open ? 'sm:grid sm:animate-fade sm:pb-[1.125rem] min-[51.5rem]:col-start-2 min-[51.5rem]:row-span-4 min-[51.5rem]:row-start-1 min-[51.5rem]:pb-0' : 'sm:hidden'}`}>
        <Calculator beside sum={amount.sum} wrong={!!amount.broken} hot={amount.hot} onPress={amount.press} className="flex" />
      </div>

      <div className={`shrink-0 pt-3 sm:row-start-5 sm:pt-[1.375rem] ${calculator.open ? 'min-[51.5rem]:row-start-4' : ''}`}>
        {error && <p role="alert" className="mb-2.5 animate-rise rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
        {asking && ask}
        <div className={`flex gap-2.5 ${away}`}>
          {beside}
          <button type="submit" disabled={busy} aria-disabled={!ready || !!amount.broken}
            className="h-13 min-w-0 flex-1 truncate rounded-full bg-blue px-3 text-[1.0625rem] font-black text-white disabled:opacity-40 aria-disabled:opacity-40 sm:h-[3.625rem]">{action}</button>
        </div>
        {onDelete && (
          <button type="button" disabled={busy} onClick={onDelete}
            className={`relative mx-auto mt-2.5 -mb-1.5 block h-9 rounded-full px-3.5 text-sm font-extrabold text-trend-up before:absolute before:-inset-1 hover:bg-trend-up/8 disabled:opacity-40 sm:-mb-3 ${away}`}>{tr('Delete')}</button>
        )}
      </div>
    </form>
  )
}
