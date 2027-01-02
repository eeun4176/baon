/*
 * useSave.ts · Saving from Plan's and the wallet pop-ups: a second tap waits for the first, a failed save keeps the
 * window open and says so, and a good one closes it and shows a toast with Undo. Also checks their dates.
 */
import { useCallback, useState } from 'react'
import { manilaDate } from '../budget/days.ts'
import { useSession } from '../session.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

export type Saving = ReturnType<typeof useSave>

/** What went wrong, in plain words: a broken money rule says it itself (a plain Error, see saveTransaction); anything else is "try again". */
const whyFailed = (e: unknown) => (e instanceof Error && e.name === 'Error' ? e.message : tr('Couldn’t save. Try again.'))

const dayText = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' })
const dayAndYear = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' })

/** "Jan 8", with the year when it isn't this one; '' without a date. */
export const shortDay = (date: string) => date && (date.slice(0, 4) === manilaDate().slice(0, 4) ? dayText : dayAndYear).format(new Date(`${date}T00:00:00Z`))

/** True when a date typed in `form` can't be right: half typed, a year like 0006 or 12026, or after the last day allowed. An empty one is fine here. */
export function hasBadDate(form: HTMLFormElement): boolean {
  return [...form.querySelectorAll<HTMLInputElement>('input[type=date]')].some((i) => i.validity.badInput || (!!i.max && i.value > i.max) || (!!i.value && !/^20\d\d-|^2100-/.test(i.value)))
}

/** Shows a toast. `info`: nothing was saved. If its Undo can't be saved, a new toast says so. */
export function useUndoToast(): (message: string, undo?: () => Promise<unknown>, info?: boolean) => void {
  const { showToast } = useSession()
  return useCallback((message, undo, info) => showToast({
    message,
    info,
    ...(undo ? { undo: () => void undo().catch((e: unknown) => showToast({ message: whyFailed(e), info: true })) } : {}),
  }), [showToast])
}

/** What a pop-up needs to save. `save` runs `run` once, then calls `onClose` and shows `message` with `undo`. */
export function useSave(onClose: () => void) {
  const toast = useUndoToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function save(run: () => Promise<unknown>, message: string, undo: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await run()
    } catch (e) {
      setBusy(false)
      return setError(whyFailed(e))
    }
    onClose()
    toast(message, undo)
  }

  return { busy, error, setError, save }
}
