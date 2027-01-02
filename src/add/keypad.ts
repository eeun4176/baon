/*
 * keypad.ts · The Add window's calculator: what each key does to the text being typed ("200+10%"), and its
 * live total. Plain functions, never eval. The text becomes centavos only on save (amountCentavos).
 * acceptTyped, centavosToText and displayAmount also serve the app's plain amount boxes.
 */
import { MAX_CENTAVOS } from '../ledger/money.ts'

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | '.' | '+' | '-' | '*' | '/' | '%' | '=' | 'back' | 'ac'

/** Adds one key to the typed text. Presses that would make it invalid are ignored. */
export function pressKey(text: string, key: Key): string {
  if (key === 'ac') return ''
  if (key === 'back') return text.slice(0, -1)
  if (key === '=') { const v = total(text); return /[-+*/%]/.test(text) && v >= 0 ? (v ? String(v) : '') : text } // folds the sum into its answer
  const last = text.split(/[-+*/]/).pop()!
  let next: string
  if (/^[-+*/]$/.test(key)) { next = text.replace(/[.]$/, ''); return next ? next.replace(/[-+*/]$/, '') + key : '' }
  if (key === '%') { next = text.replace(/[.]$/, ''); return /\d$/.test(next) ? next + '%' : text }
  if (last.endsWith('%')) return text
  if (key === '.') return last.includes('.') ? text : text + (last ? '.' : '0.')
  const [whole, cents] = last.split('.')
  if (cents !== undefined ? cents.length + key.length > 2 : whole.length + key.length > 7) return text // most: 7 whole digits and 2 decimals
  if (key === '00' && (!last || last === '0')) return text
  next = last === '0' ? text.slice(0, -1) + key : text + key
  return next.length > 60 ? text : next
}

/** The live total in pesos. × and ÷ go first. A percent after + or − is a share of the total so far: 200 + 10% = 220. NaN when dividing by 0. */
export function total(text: string): number {
  let sum = 0, sign = 1, term = 0, percent = false, first = true, op = ''
  const add = () => { sum += sign * (percent ? (first ? term / 100 : sum * term / 100) : term); first = false }
  for (const [, n, p, o] of text.replace(/[-+*/.]+$/, '').matchAll(/([0-9.]+)(%?)|([-+*/])/g)) {
    if (o === '+' || o === '-') { add(); sign = o === '+' ? 1 : -1; op = ''; percent = false }
    else if (o) { if (percent) { term /= 100; percent = false } op = o }
    else { const v = Number(n), share = p ? v / 100 : v; if (op) term = op === '*' ? term * share : term / share; else { term = v; percent = !!p } }
  }
  add()
  return isFinite(sum) ? Math.round(sum * 100) / 100 : NaN
}

/** True while the text is a sum ("200+10%"), not just a number. */
export const isSum = (text: string): boolean => /[-+*/%]/.test(text)

/** The total as centavos to save, or null when it can't be saved: nothing, ₱0, below zero, divided by 0, or too big. */
export function amountCentavos(text: string): number | null {
  const centavos = Math.round(total(text) * 100)
  return centavos > 0 && centavos <= MAX_CENTAVOS ? centavos : null
}

const SIGN: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷' }

/** A sum as it's shown: "200+10%*3" → "200 + 10% × 3". */
export const spaced = (text: string): string => text.replace(/[-+*/]/g, (c) => ` ${SIGN[c]} `)

/**
 * For amounts typed in a real text box. Returns the cleaned text if it has at most
 * 7 digits and 2 decimals, else null (ignore it).
 */
export function acceptTyped(typed: string): string | null {
  const text = typed.replace(/[,\s₱]/g, '')
  return /^\d{0,7}(\.\d{0,2})?$/.test(text) ? text.replace(/^0+(?=\d)/, '') : null
}

/** Editing: centavos back to keypad text without float math (1550 → "15.50", 1500 → "15"). */
export function centavosToText(centavos: number): string {
  const cents = centavos % 100
  return cents === 0 ? String(centavos / 100) : `${Math.floor(centavos / 100)}.${String(cents).padStart(2, '0')}`
}

/** Display form while typing: "1500" → "1,500", "15.5" → "15.5", "" → "0". */
export function displayAmount(text: string): string {
  if (text === '') return '0'
  const [whole, cents] = text.split('.')
  const grouped = Number(whole).toLocaleString('en-PH')
  return cents === undefined ? grouped : `${grouped}.${cents}`
}
