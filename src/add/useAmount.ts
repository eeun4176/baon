/*
 * useAmount.ts · An amount typed on the calculator or a real keyboard: the sum so far ("5000×2"), its total, and why it
 * can't be saved. Shared by Add entry, Add to Plan and the wallet pop-up; AmountDisplay.tsx shows it, keypad.ts does the math.
 */
import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { formatPeso, MAX_CENTAVOS } from '../ledger/money.ts'
import { tr } from '../i18n/i18n.ts'
import { amountCentavos, displayAmount, isSum, pressKey, spaced, total, type Key } from './keypad.ts'

export type Amount = ReturnType<typeof useAmount>

const TYPED: Record<string, Key> = { Backspace: 'back', Delete: 'ac', x: '*', X: '*', ',': '.' } // keyboard keys with another name on the pad

/** True on a touch screen, which has no keys to type with: the calculator starts open there. */
export const isTouch = () => window.matchMedia('(pointer: coarse)').matches

/**
 * The amount being typed. The whole `dialog` listens, so typing works without clicking the amount first.
 * `typing`: false while another step is showing; `onEdit`: clears old errors;
 * `onEnter`: saves or goes on; `replaces`: the first digit takes the place of `start`, while + or − adds to it.
 */
export function useAmount({ dialog, start = '', typing = true, replaces = false, onEdit, onEnter }: {
  dialog: RefObject<HTMLDialogElement | null>
  start?: string
  typing?: boolean
  replaces?: boolean
  onEdit: () => void
  onEnter: () => void
}) {
  const [text, setText] = useState(start) // what's typed: "15.5" or a sum like "200+10%"
  const [hot, setHot] = useState<Key | null>(null) // the key just typed on a keyboard
  const fresh = useRef(replaces) // nothing typed yet
  const tabbed = useRef(false) // moving with the Tab key: Enter then presses the focused button instead of saving

  const value = total(text)
  const noTotal = Number.isNaN(value) ? tr('Can’t divide by 0') : value * 100 > MAX_CENTAVOS ? tr('That’s too much to save') : ''
  const broken = noTotal || (value < 0 ? tr('That’s below ₱0') : '')

  /** Applies a number pad key and clears any old error. */
  function press(key: Key) {
    onEdit()
    const over = fresh.current && /^[\d.]/.test(key)
    fresh.current = false
    setText((t) => over ? pressKey('', key) : (key === '=' && amountCentavos(t) === null ? t : pressKey(t, key))) // "=" never folds into an answer that can't be saved
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Tab') return void (tabbed.current = true)
    if (e.key === 'Enter') {
      if (tabbed.current && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      if (!e.repeat) onEnter()
      return
    }
    // Boxes take their own keys. Only the unseen date box (DateBox) gives digits back to the amount once a day was picked by mouse or touch.
    if (!typing || (e.target instanceof HTMLInputElement && (tabbed.current || !e.target.classList.contains('date-cover')))) return
    const key = TYPED[e.key] ?? e.key
    if (!/^(\d|[-+*/.%=]|back|ac)$/.test(key)) return
    e.preventDefault()
    if (!tabbed.current) dialog.current?.focus({ preventScroll: true }) // no focus ring on whatever was clicked last
    press(key as Key)
    setHot(key as Key)
  })
  useEffect(() => {
    const onDown = () => { tabbed.current = false }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onDown)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onDown)
    }
  }, [])
  useEffect(() => {
    if (!hot) return
    const id = window.setTimeout(() => setHot(null), 130)
    return () => window.clearTimeout(id)
  }, [hot])

  return {
    text,
    setText,
    press,
    hot,
    value, // in pesos; NaN when divided by 0
    centavos: amountCentavos(text), // null while it can't be saved
    broken, // why it can't be saved, in words
    sum: broken || (isSum(text) ? spaced(text) : ''),
    shown: (noTotal ? '0' : isSum(text) ? formatPeso(Math.round(Math.abs(value) * 100)).slice(1) : displayAmount(text)).trim(),
  }
}
