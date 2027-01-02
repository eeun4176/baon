/*
 * ClassDays.tsx · Plan's "Class days" pop-up: which days the baon is split over, and a break (suspension, holiday,
 * sembreak). On a break every day gets a budget and the streak is paused. Nothing changes until Save.
 */
import { useState, type FormEvent } from 'react'
import { editableBreak, withClassDays } from '../budget/allowance.ts'
import { addDays, manilaDate } from '../budget/days.ts'
import { useSession } from '../session.ts'
import { Modal } from '../ui/Modal.tsx'
import { DateField, SaveButtons, SwitchRow } from './PlanFields.tsx'
import { hasBadDate, useSave } from './useSave.ts'
import { tr } from '../i18n/i18n.ts'

const DAYS = [[tr('Su'), tr('Sunday')], [tr('Mo'), tr('Monday')], [tr('Tu'), tr('Tuesday')], [tr('We'), tr('Wednesday')], [tr('Th'), tr('Thursday')], [tr('Fr'), tr('Friday')], [tr('Sa'), tr('Saturday')]]

/** The pop-up. */
export function ClassDays({ onClose }: { onClose: () => void }) {
  const { allowance, updateAllowance } = useSession()
  const today = manilaDate()
  const current = editableBreak(allowance, today)
  const started = !!current && current.from <= today // its first day stays, so days that already passed keep their streak
  const [days, setDays] = useState(allowance.classWeekdays)
  const [only, setOnly] = useState(allowance.countClassDays)
  const [rest, setRest] = useState(!!current)
  const [from, setFrom] = useState(current?.from ?? today)
  const [to, setTo] = useState(current?.to ?? addDays(today, 6))
  const { busy, error, setError, save } = useSave(onClose)
  const noDays = only && !days.length
  const badBreak = rest && (!from || !to || to < from || to < today || (!started && from < today))

  /** Turns one day on or off. */
  const toggle = (day: number) => setDays(days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort())

  /** Saves the days and the break together, with one Undo. */
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (hasBadDate(e.currentTarget)) return setError(tr('Check the date.'))
    if (noDays) return setError(tr('Pick at least one day'))
    if (badBreak) return setError(to && from && to < from ? tr('The last day can’t be before the first one.') : tr('Pick dates from today on.'))
    return save(() => updateAllowance(withClassDays(allowance, { days, only, rest: rest ? { from, to } : null }, today)), tr('Class days saved'), () => updateAllowance(allowance))
  }

  return (
    <Modal title={tr('Class days')} onClose={onClose}>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <div role="group" aria-label={tr('Days with class')} className="grid grid-cols-7 gap-[clamp(0.25rem,1.5vw,0.5rem)]">
          {DAYS.map(([short, long], day) => (
            <button key={day} type="button" aria-label={long} aria-pressed={days.includes(day)} onClick={() => { toggle(day); setError('') }}
              className={`mx-auto aspect-square w-full max-w-[3.125rem] rounded-full text-sm font-black ${days.includes(day) ? 'bg-blue text-white' : 'bg-page text-muted hover:bg-pebble'}`}>
              {short}</button>
          ))}
        </div>
        <SwitchRow title={tr('Count only class days')} text={only ? tr('Your baon is split over these days') : tr('Every day gets a budget')} checked={only} onChange={(on) => { setOnly(on); setError('') }} />
        <div className="h-0.5 rounded-full bg-pebble" />
        <SwitchRow title={tr('On a break')} text={tr('Every day gets a budget. Streak is paused.')} checked={rest} onChange={(on) => { setRest(on); setError('') }} />
        {rest && (
          <div className="flex gap-3">
            <DateField label={tr('From')} value={from} min={today} disabled={started} onChange={(v) => { setFrom(v); setError('') }} />
            <DateField label={tr('Until')} value={to} min={from > today ? from : today} onChange={(v) => { setTo(v); setError('') }} />
          </div>
        )}
        <SaveButtons text={noDays ? tr('Pick at least one day') : tr('Save')} ready={!noDays && !badBreak} busy={busy} error={error} />
      </form>
    </Modal>
  )
}
