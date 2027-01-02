/*
 * useDialog.ts · What every pop-up (Modal.tsx, Sheet.tsx) does the same way: opens over the page, closes with Esc or a
 * press outside, and gives keyboard focus back to what opened it.
 */
import { useLayoutEffect, useRef, type PointerEvent, type RefObject, type SyntheticEvent } from 'react'

// The button just clicked, by mouse, touch or keyboard. Safari doesn't focus a button on a click, so the browser can't find its way back to it alone.
let pressed: HTMLElement | null = null
window.addEventListener('keydown', () => { pressed = null }, true) // a shortcut opens a pop-up without any button
window.addEventListener('click', (e) => { pressed = e.target instanceof Element ? e.target.closest<HTMLElement>('button, a') : null }, true)

/** Opens `dialog` once it's on the page, then runs `onOpen` (to choose what gets focus). Returns the props its element needs. */
export function useDialog(dialog: RefObject<HTMLDialogElement | null>, onClose: () => void, onOpen?: (el: HTMLDialogElement) => void) {
  const outside = useRef(false) // the press began and ended on the dimmed backdrop, with no list open to close first

  // A layout effect: its close() still finds the window on the page, and gives focus back to what opened it.
  useLayoutEffect(() => {
    const el = dialog.current!
    const opener = pressed
    el.showModal()
    onOpen?.(el)
    return () => {
      el.close()
      // What opened it may be gone by now (a deleted row) or hidden: then focus goes to the page instead of nowhere.
      setTimeout(() => {
        const page = document.querySelector('main')
        const lost = () => document.activeElement === document.body || document.activeElement === page
        if (!page || !lost() || document.querySelector('dialog[open]')) return
        opener?.focus({ preventScroll: true }) // does nothing if it's gone or hidden
        if (!lost()) return
        page.tabIndex = -1
        page.style.outline = 'none'
        page.focus({ preventScroll: true })
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, [])

  return {
    onCancel: (e: SyntheticEvent) => { e.preventDefault(); onClose() }, // Esc
    onPointerDown: (e: PointerEvent) => { outside.current = e.target === dialog.current && !dialog.current.querySelector('[role="listbox"]') },
    onPointerUp: (e: PointerEvent) => { if (e.target !== dialog.current) outside.current = false },
    onClick: (e: SyntheticEvent) => { if (e.target === dialog.current && outside.current) onClose() },
  }
}
