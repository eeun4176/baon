/*
 * WalletFields.tsx · The parts shared by the Add wallet and Edit wallet pop-ups: the card colors, the yearly interest
 * and a question that must be answered before saving.
 */
import type { Wallet } from '../ledger/ledger.ts'
import { cardPaint, LOOK_COLORS } from '../ui/walletLook.ts'
import { tr } from '../i18n/i18n.ts'

/** Auto and our 8 colors. `wallet` (without its color) gives Auto's: the bank's or e-wallet's, else charcoal. */
export function CardColors({ wallet, color, onPick, className }: { wallet: Pick<Wallet, 'id' | 'name' | 'type'>; color: string | undefined; onPick: (color: string | undefined) => void; className: string }) {
  const auto = cardPaint(wallet, {})
  return (
    <div role="radiogroup" aria-label={tr('Card color')} className={`grid ${className}`}>
      {[{ hex: undefined, name: tr('Auto') }, ...LOOK_COLORS].map(({ hex, name }) => (
        // ::before reaches the next swatch, so the small ones are still easy to tap
        <button key={name} type="button" role="radio" aria-checked={color === hex} aria-label={name} title={name} onClick={() => onPick(hex)}
          style={{ background: hex ?? auto.base, color: auto.text }}
          className="relative mx-auto grid aspect-square w-full max-w-9 place-items-center rounded-full text-[0.625rem] font-black ring-offset-2 ring-offset-card before:absolute before:-inset-x-[0.1875rem] before:-inset-y-2 aria-checked:ring-2 aria-checked:ring-ink">
          {hex ? '' : name}</button>
      ))}
    </div>
  )
}

/** The yearly rate, e.g. 3.75. Its label is around it, in the pop-up. */
export function RateBox({ value, onChange, className }: { value: string; onChange: (v: string) => void; className: string }) {
  return (
    <span className={`flex items-center gap-1 rounded-[1.125rem] bg-page px-4 text-ink focus-within:ring-[2.5px] focus-within:ring-blue ${className}`}>
      <input data-typing inputMode="decimal" autoComplete="off" placeholder="0" value={value} onChange={(e) => { if (/^\d{0,2}(\.\d{0,2})?$/.test(e.target.value)) onChange(e.target.value) }}
        className="h-full min-w-0 flex-1 bg-transparent text-right text-[1.0625rem] font-black outline-none placeholder:text-muted" />
      <span aria-hidden="true" className="font-black text-muted">%</span>
    </span>
  )
}

/** A question before saving, in place of the main button. `no` goes back to the form; `yes` saves. */
export function Ask({ text, no, yes, onNo, onYes, busy }: { text: string; no: string; yes: string; onNo: () => void; onYes: () => void; busy: boolean }) {
  return (
    <div role="alert" className="animate-rise rounded-3xl bg-page p-4 text-center">
      <p className="font-semibold">{text}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onNo} className="min-h-12 flex-1 rounded-full bg-pebble px-1.5 leading-tight font-extrabold hover:bg-pebble-2">{no}</button>
        <button type="button" onClick={onYes} disabled={busy} className="min-h-12 flex-1 rounded-full bg-blue px-1.5 leading-tight font-extrabold text-white disabled:opacity-40">{yes}</button>
      </div>
    </div>
  )
}
