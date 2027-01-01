/*
 * useDropdown.ts · Open/closed state for a small menu under (or above) a button: the profile menu,
 * History's category filter, Home's wallet options and notes. Closes on a click elsewhere or Esc
 * (Esc puts keyboard focus back on the button).
 */
import { useEffect, useRef, useState } from 'react'

/** [open, setOpen, box]: put `box` on the element that holds both the menu and its button (aria-expanded). */
export function useDropdown() {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault() // inside a pop-up, Esc closes the menu, not the pop-up
      setOpen(false)
      box.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus()
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return [open, setOpen, box] as const
}
