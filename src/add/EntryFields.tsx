/*
 * EntryFields.tsx · The boxes under the amount in Add entry and Add to Plan: a note or name, the date, and the button
 * that shows the rest of the categories.
 */
import { Icon, type IconName } from '../ui/kit.tsx'
import { tr } from '../i18n/i18n.ts'

const box = 'flex h-[3.125rem] items-center rounded-[1.125rem] bg-page focus-within:ring-[2.5px] focus-within:ring-blue sm:h-14 sm:rounded-[1.25rem]'

/** A text box that says what it's for inside it. `isName`: what the record is called, where Enter goes while it's empty. */
export function TextBox({ label, placeholder, value, onChange, maxLength, icon, isName }: { label: string; placeholder: string; value: string; onChange: (v: string) => void; maxLength: number; icon?: IconName; isName?: boolean }) {
  return (
    <label className={`${box} min-w-0 flex-1 cursor-text gap-[0.6875rem] px-[0.9375rem] text-muted sm:px-[1.125rem]`}>
      {icon && <Icon name={icon} className="size-[1.125rem] shrink-0" />}
      <input data-typing data-name={isName} aria-label={label} placeholder={placeholder} value={value} maxLength={maxLength} autoComplete="off" onChange={(e) => onChange(e.target.value)}
        className="h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] font-extrabold text-ink outline-none placeholder:text-muted sm:text-base" />
    </label>
  )
}

/** The date as words ("Today", "Jan 8"). The real date box lies over it, unseen, so a tap opens the device's own calendar.
 *  The default `max` stops a 5-digit year, which can't be shown as words. */
export function DateBox({ label, caption, text, value, onChange, min, max = '2100-12-31' }: { label: string; caption?: string; text: string; value: string; onChange: (v: string) => void; min?: string; max?: string }) {
  return (
    <span className={`${box} relative shrink-0 gap-2 px-[0.8125rem] whitespace-nowrap hover:brightness-98 sm:gap-2.5 sm:px-4`}>
      <Icon name="calendar" className="size-[1.125rem] shrink-0 text-muted max-[21.875rem]:hidden" />
      <span aria-hidden="true" className="flex flex-col text-sm leading-tight font-black sm:text-[0.9375rem]">
        {caption && <small className="text-[0.71875rem] font-extrabold text-muted sm:text-xs">{caption}</small>}{text}
      </span>
      <input type="date" aria-label={label} value={value} min={min} max={max} onChange={(e) => e.target.value.length <= 10 && onChange(e.target.value)}
        onClick={(e) => { try { e.currentTarget.showPicker() } catch { /* an older browser opens it by itself */ } }}
        className="date-cover absolute inset-0 size-full cursor-pointer text-base opacity-0" />
    </span>
  )
}

/** Shows the other categories. */
export function MoreButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-pebble text-[0.8125rem] font-black hover:bg-pebble-2 sm:h-13 sm:gap-2 sm:rounded-[1.1875rem] sm:text-base">
      <Icon name="dots" className="size-[1.125rem]" /> {tr('More')}</button>
  )
}
