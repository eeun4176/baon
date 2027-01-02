/*
 * useCalculator.ts · Whether the calculator shows in Add entry, Add to Plan, Pay and Edit wallet. Phones: it starts open
 * each time, except in Edit wallet, where the amount rarely changes.
 * Wider screens: it's behind its button, and stays as the student left it on this device.
 */
import { useState } from 'react'
import { isTouch } from './useAmount.ts'

export type CalculatorState = ReturnType<typeof useCalculator>

const KEY = 'baon.calculator' // 'open' or 'closed'

/** Whether it was left open. First time: open on touch screens, which have no keys to type with. */
function leftOpen(): boolean {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved) return saved === 'open'
  } catch {
    // can't read it · use the default
  }
  return isTouch()
}

/** `open` is for wider screens, `pad` for phones; `startPad`: whether it starts open there. */
export function useCalculator(startPad = true) {
  const [open, setOpen] = useState(leftOpen)
  const [pad, setPad] = useState(startPad)

  /** Wider screens: shows or hides it, and remembers. */
  function toggle() {
    setOpen(!open)
    try {
      localStorage.setItem(KEY, open ? 'closed' : 'open')
    } catch {
      // not remembered · fine
    }
  }

  return { open, toggle, pad, togglePad: () => setPad(!pad), showPad: () => setPad(true) }
}
