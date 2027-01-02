/*
 * WalletFields.tsx · The parts of the Add wallet and Edit wallet pop-ups: the card colors, the name beside its yearly
 * interest, and a question that must be answered before saving or removing.
 */
import { useEffect, useState, type Ref } from 'react'
import type { Wallet } from '../ledger/ledger.ts'
import { Caption, RateField, TextField } from '../plan/PlanFields.tsx'
import { Icon } from '../ui/kit.tsx'
import { cardPaint, LOOK_COLORS, RAINBOW } from '../ui/walletLook.ts'
import { ColorMixer } from './ColorMixer.tsx'
import { tr } from '../i18n/i18n.ts'

// ::before reaches the next swatch, so the small ones are still easy to tap
const SWATCH = 'relative mx-auto grid aspect-square w-full max-w-9 place-items-center rounded-full text-[0.625rem] font-black ring-offset-2 ring-offset-card before:absolute before:-inset-x-[0.1875rem] before:-inset-y-2 aria-checked:ring-2 aria-checked:ring-ink'
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' }) // phones: the sliders open below what's in view

/** "Card color": Auto, our 8 colors, and Custom, which opens the sliders of Home's Customize. `wallet` (without its color) gives Auto's: the bank's or e-wallet's, else charcoal. */
export function CardColors({ wallet, color, onPick }: { wallet: Pick<Wallet, 'id' | 'name' | 'type'>; color: string | undefined; onPick: (color: string | undefined) => void }) {
  const [mixing, setMixing] = useState(false)
  const auto = cardPaint(wallet, {})
  const custom = LOOK_COLORS.some((c) => c.hex === color) ? undefined : color
  return (
    <div className="flex flex-col gap-[0.4375rem]">
      <Caption>{tr('Card color')}</Caption>
      <div role="radiogroup" aria-label={tr('Card color')} className="grid grid-cols-10 gap-1.5 pt-0.5">
        {[{ hex: undefined, name: tr('Auto') }, ...LOOK_COLORS].map(({ hex, name }) => (
          <button key={name} type="button" role="radio" aria-checked={color === hex} aria-label={name} title={name} onClick={() => { setMixing(false); onPick(hex) }}
            style={{ background: hex ?? auto.base, color: auto.text }} className={SWATCH}>
            {hex ? '' : name}</button>
        ))}
        <button type="button" role="radio" aria-checked={!!custom} aria-expanded={mixing} aria-label={tr('Custom')} title={tr('Custom')} onClick={() => setMixing(!mixing)} style={{ background: RAINBOW }} className={SWATCH}>
          <span className="grid size-[68%] place-items-center rounded-full bg-card text-ink" style={custom ? { background: custom, color: cardPaint(wallet, { color: custom }).text } : undefined}><Icon name="palette" className="size-3" /></span>
        </button>
      </div>
      {mixing && <div ref={reveal} className="scroll-mb-3 pt-1.5"><ColorMixer color={(color ?? LOOK_COLORS[0].hex).toLowerCase()} onTry={onPick} onPick={onPick} /></div>}
    </div>
  )
}

/** A wallet's name and, beside it, its yearly interest. */
export function NameAndRate({ ref, name, onName, rate, onRate }: { ref?: Ref<HTMLInputElement>; name: string; onName: (v: string) => void; rate: string; onRate: (v: string) => void }) {
  return (
    <div className="flex gap-2 sm:gap-2.5">
      <div className="flex min-w-0 flex-[1.6]"><TextField ref={ref} label={tr('Name')} value={name} maxLength={40} onChange={onName} /></div>
      <div className="flex min-w-0 flex-1"><RateField value={rate} onChange={onRate} /></div>
    </div>
  )
}

/** A question before saving or removing, in place of the main button. It takes no taps at first, so a double tap on that button can't answer it. `no` is the quiet answer, `yes` the main one (`danger`: red). */
export function Ask({ title, text, no, yes, onNo, onYes, busy, danger = false }: { title?: string; text: string; no: string; yes: string; onNo: () => void; onYes: () => void; busy: boolean; danger?: boolean }) {
  const [ready, setReady] = useState('') // the question that takes taps
  useEffect(() => {
    const id = window.setTimeout(() => setReady(text), 400)
    return () => window.clearTimeout(id)
  }, [text])
  return (
    <div role="alert" className={`animate-rise rounded-3xl bg-page p-4 text-center ${ready === text ? '' : 'pointer-events-none'}`}>
      {title && <p className="text-[1.0625rem] leading-snug font-black">{title}</p>}
      <p className={title ? 'text-sm font-bold text-muted' : 'font-semibold'}>{text}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onNo} disabled={busy} className="min-h-12 flex-1 rounded-full bg-pebble px-1.5 leading-tight font-extrabold hover:bg-pebble-2 disabled:opacity-40">{no}</button>
        <button type="button" onClick={onYes} disabled={busy} className={`min-h-12 flex-1 rounded-full px-1.5 leading-tight font-extrabold disabled:opacity-40 ${danger ? 'bg-trend-up text-card' : 'bg-blue text-white'}`}>{yes}</button>
      </div>
    </div>
  )
}
