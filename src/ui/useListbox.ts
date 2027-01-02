/*
 * useListbox.ts · The keyboard and open/closed state of a list of choices under a button (ListPanel in Listbox.tsx): arrows
 * move, Enter picks, Esc closes only the list.
 */
import { useEffect, useRef, type KeyboardEvent } from 'react'
import { useDropdown } from './useDropdown.ts'

const STEP: Record<string, number> = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 } // the list has two columns

/** What the button and its list need. `box` and `onKeyDown` go on the element around both; `list` on the ListPanel. */
export function useListbox() {
  const [open, setOpen, box] = useDropdown()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) (list.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list.current?.querySelector<HTMLElement>('[role="option"]'))?.focus({ preventScroll: true })
  }, [open])

  /** Closes the list and puts the keyboard back on the button. */
  function close() {
    setOpen(false)
    box.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus({ preventScroll: true })
  }

  /** While the list is open it has the keyboard: nothing reaches the amount. Esc is handled by useDropdown. */
  function onKeyDown(e: KeyboardEvent) {
    if (!open || e.key === 'Escape') return
    if (e.key === 'Tab') return close() // the window must see Tab too: Enter then presses the button reached
    e.stopPropagation()
    if (!STEP[e.key]) return
    e.preventDefault()
    const all = [...list.current!.querySelectorAll<HTMLElement>('[role="option"]')]
    all[Math.max(0, Math.min(all.length - 1, all.indexOf(document.activeElement as HTMLElement) + STEP[e.key]))].focus()
  }

  return { open, toggle: () => setOpen(!open), close, box, list, onKeyDown }
}
