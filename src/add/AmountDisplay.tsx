/*
 * AmountDisplay.tsx · The big amount on top of Add entry, Add to Plan and the wallet pop-up. What's typed comes from
 * useAmount.ts. In the forms it's centered with the sum above it; in the wallet pop-up (AmountPanel) wider screens get
 * a gray panel with the calculator button.
 */
import type { CSSProperties } from 'react'
import { Icon } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'
import type { Amount } from './useAmount.ts'

/** The amount's size in px: smaller when it's long, so ₱9,999,999.99 still fits. */
const sizeOf = (shown: string) => (shown.length > 11 ? 38 : shown.length > 9 ? 44 : shown.length > 7 ? 54 : shown.length > 5 ? 64 : 76)

/** The number itself. Low phones: a little smaller, so the keys and Save still fit. */
function Digits({ amount, className }: { amount: Amount; className: string }) {
  const { text, value, broken, shown } = amount
  return (
    <p role="status" className={`flex items-baseline gap-[0.3125rem] font-black tracking-[-0.045em] whitespace-nowrap ${className}`}>
      <span className="sr-only">{broken || tr('Amount: {0}', `${value < 0 ? '−' : ''}₱${shown}`)}</span>
      <span aria-hidden="true" className="text-[2rem] tracking-normal text-muted/80">{value < 0 ? '−₱' : '₱'}</span>
      <span aria-hidden="true" style={{ '--size': `${sizeOf(shown)}px` } as CSSProperties} className={`text-[length:min(var(--size),8.8dvh)] leading-none sm:text-[length:var(--size)] ${text ? '' : 'text-bar'}`}>{shown}</span>
      <span aria-hidden="true" style={{ height: sizeOf(shown) * 0.72 }} className="add-caret -ml-0.5 hidden w-[3px] self-center rounded-full bg-blue sm:block" />
    </p>
  )
}

/** A form's amount. `question`: for screen readers; `note`: what the line above says while there's no sum; a tap brings the phone's keys back (`onTap`). */
export function AmountDisplay({ amount, question, note, onTap }: { amount: Amount; question: string; note?: string; onTap: () => void }) {
  return (
    <section onClick={onTap} className="shrink-0 pt-[clamp(0.25rem,1.7dvh,1.125rem)] pb-1 text-center sm:pt-2.5 sm:pb-1.5">
      <p className="sr-only">{question}</p>
      <p aria-hidden={!!amount.sum} className={`h-[1.125rem] truncate text-sm leading-[1.125rem] font-extrabold sm:h-5 sm:leading-5 ${amount.broken ? 'text-trend-up' : 'text-muted'}`}>{amount.sum || note}</p>
      <Digits amount={amount} className="h-[clamp(2.875rem,9.4dvh,5.125rem)] justify-center sm:h-[5.375rem]" />
    </section>
  )
}

/** The wallet pop-up's amount. */
export function AmountPanel({ amount, calculator, onToggle }: { amount: Amount; calculator: boolean; onToggle: () => void }) {
  return (
    <section className="relative flex shrink-0 flex-col-reverse pt-[clamp(0.25rem,1.6dvh,1.125rem)] sm:flex-col sm:rounded-[1.625rem] sm:bg-page sm:px-[1.375rem] sm:pt-[1.125rem] sm:pb-3.5">
      <p aria-hidden="true" className={`h-5 truncate text-center text-sm leading-5 font-black sm:pr-14 sm:text-left ${amount.broken ? 'text-trend-up' : 'max-sm:text-muted'}`}>{amount.sum}</p>
      <Digits amount={amount} className="h-[clamp(3.875rem,10dvh,5.25rem)] justify-center sm:h-[5.25rem] sm:justify-start" />
      <button type="button" aria-pressed={calculator} aria-label={tr('Calculator')} title={calculator ? tr('Hide calculator') : tr('Show calculator')} onClick={onToggle}
        className={`absolute top-4 right-4 hidden size-11 place-items-center rounded-[0.9375rem] sm:grid ${calculator ? 'bg-blue text-white' : 'bg-card'}`}>
        <Icon name="calculator" className="size-5" />
      </button>
    </section>
  )
}
