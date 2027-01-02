/*
 * PlanFields.tsx · The boxes, chips, switches and buttons shared by Plan's pop-ups (Add to Plan, pay, Class days) and the wallet ones,
 * so they all look and work the same.
 */
import type { ReactNode, Ref } from 'react'
import { Switch } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'

const box = 'h-12 sm:h-[3.375rem] w-full min-w-0 rounded-[1.125rem] bg-page px-4 text-base font-extrabold text-ink outline-none placeholder:font-bold placeholder:text-muted'
const focus = 'focus:ring-[2.5px] focus:ring-blue'
const caption = 'text-[0.8125rem] font-extrabold text-muted'
const quiet = 'min-h-9 rounded-full px-3.5 text-sm font-extrabold'

/** The words above something that isn't one box, like a row of choices, in the style of the boxes' labels. */
export function Caption({ children }: { children: ReactNode }) {
  return <span aria-hidden="true" className={caption}>{children}</span>
}

/** A small label above its box. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className={`flex min-w-0 flex-1 flex-col gap-[0.4375rem] ${caption}`}>{label}{children}</label>
}

/** A text box with its label. */
export function TextField({ ref, label, value, onChange, maxLength, placeholder }: { ref?: Ref<HTMLInputElement>; label: string; value: string; onChange: (v: string) => void; maxLength: number; placeholder?: string }) {
  return (
    <Field label={label}>
      <input ref={ref} data-typing value={value} maxLength={maxLength} autoComplete="off" placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${box} ${focus}`} />
    </Field>
  )
}

/** The yearly interest of a wallet, in percent, e.g. 3.75. It can stay empty. */
export function RateField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Field label={tr('Interest a year')}>
      <span className={`${box} flex items-center gap-1 focus-within:ring-[2.5px] focus-within:ring-blue`}>
        <input data-typing inputMode="decimal" autoComplete="off" placeholder="0" title={tr('Optional. Find it in your bank’s app.')} value={value} onChange={(e) => { if (/^\d{0,2}(\.\d{0,2})?$/.test(e.target.value)) onChange(e.target.value) }}
          className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
        <span aria-hidden="true" className="font-black">%</span>
      </span>
    </Field>
  )
}

/** A date box with its label. */
export function DateField({ label, value, onChange, min, disabled }: { label: string; value: string; onChange: (v: string) => void; min?: string; disabled?: boolean }) {
  return (
    <Field label={label}>
      <input type="date" value={value} min={min} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${box} ${focus} disabled:opacity-60 max-[22.5rem]:pl-3 max-[22.5rem]:text-sm`} />
    </Field>
  )
}

/** A switch with what it does beside it. */
export function SwitchRow({ title, text, checked, onChange }: { title: string; text: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3.5">
      <span className="flex min-w-0 flex-col">
        <span className="text-base font-extrabold">{title}</span>
        <span aria-live="polite" className="text-[0.8125rem] font-bold text-muted">{text}</span>
      </span>
      <Switch label={title} checked={checked} onChange={onChange} />
    </div>
  )
}

/** One short gray line that explains something. */
export function Hint({ children }: { children: ReactNode }) {
  return <p className="text-[0.8125rem] font-bold text-muted">{children}</p>
}

/**
 * The bottom of a pop-up: the error and the main button. The main button looks faded until
 * everything is filled in (`ready`), but still answers a tap by saying what's missing.
 */
export function SaveButtons({ text, ready = true, busy, error }: { text: string; ready?: boolean; busy: boolean; error: string }) {
  return (
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
      <button type="submit" disabled={busy} aria-disabled={!ready} className="min-h-14 w-full rounded-full bg-blue px-4 text-[1.0625rem] font-black text-white disabled:opacity-40 aria-disabled:opacity-40">{text}</button>
    </div>
  )
}

/** A quiet button under the main one. `danger` = red, for deleting. */
export function QuietButton({ text, onClick, danger = false }: { text: string; onClick: () => void; danger?: boolean }) {
  return <button type="button" onClick={onClick} className={`${quiet} ${danger ? 'text-trend-up hover:bg-trend-up/8' : 'text-blue hover:bg-page'}`}>{text}</button>
}
