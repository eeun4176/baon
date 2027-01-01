/*
 * CustomizeWallet.tsx · "Customize" in Home's wallet: pick the wallet or one of its cards, then a design
 * and a color, or any color mixed in ColorMixer. Every tap shows and saves at once: the wallet's look in walletPrefs, a card's on its own
 * wallet record. Cash is a bill, so it has no look.
 */
import { useRef, useState } from 'react'
import type { Wallet } from '../ledger/ledger.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { cardPaint, DESIGNS, LOOK_COLORS, pursePaint, RAINBOW, type Look } from '../ui/walletLook.ts'
import { ColorMixer } from './ColorMixer.tsx'
import { MiniWallet } from './WalletArt.tsx'
import { walletIcon } from './walletParts.ts'
import { tr } from '../i18n/i18n.ts'

const RING = 'shadow-[0_0_0_2px_var(--color-card),0_0_0_5px_var(--color-ink)]' // around the picked one
const LABEL = 'text-sm font-black'
const NAME = 'w-full truncate text-center'

/** The Customize card. `target`: 'wallet' or a wallet id; `amountOf` and `total` come masked if hidden. */
export function CustomizeWallet({ cards, amountOf, total, target, onTarget, onDone }: {
  cards: Wallet[]
  amountOf: (w: Wallet) => string
  total: string
  target: string
  onTarget: (id: string) => void
  onDone: () => void
}) {
  const { walletPrefs, saveWalletPrefs, saveWalletLook, showToast } = useSession()
  // A card's record updates only after it's stored, so its newest look waits here: a quick second tap builds on it.
  const [unsaved, setUnsaved] = useState<Record<string, Look>>({})
  const [trying, setTrying] = useState<{ target: string; color: string } | null>(null) // while a slider is dragged: shown, not saved yet
  const [mixing, setMixing] = useState(false) // the custom color sliders are open
  const queue = useRef(Promise.resolve())
  const done = useRef<HTMLButtonElement>(null)

  const card = cards.find((w) => w.id === target) // none = the wallet itself
  /** Puts the color being tried on top of a saved look. */
  const withTry = (id: string, saved: Look): Look => (trying?.target === id ? { ...saved, color: trying.color } : saved)
  const lookOf = (w: Wallet): Look => withTry(w.id, unsaved[w.id] ?? { color: w.color, design: w.design })
  const purseLook = withTry('wallet', walletPrefs.look)
  const look = card ? lookOf(card) : purseLook
  const custom = look.color && !LOOK_COLORS.some((c) => c.hex.toLowerCase() === look.color?.toLowerCase()) ? look.color : undefined
  const design = DESIGNS.some((d) => d.id === look.design) ? look.design : 'plain'
  const paintOf = (l: Look, strong?: boolean) => (card ? cardPaint(card, l, strong) : pursePaint(l, strong))
  const paint = paintOf(look)
  const auto = paintOf({})
  const name = card ? card.name : tr('Wallet')
  const mini = { purse: pursePaint(purseLook), cards: cards.map((w) => cardPaint(w, lookOf(w))) }

  /** Shows a look now and saves it, one save after another so the last tap wins. */
  function pick(next: Look) {
    setTrying(null)
    if (!card) return void saveWalletPrefs({ ...walletPrefs, look: next })
    setUnsaved((u) => ({ ...u, [card.id]: next }))
    queue.current = queue.current
      .then(() => saveWalletLook(card.id, next))
      .catch(() => showToast({ message: tr('Couldn’t save. Try again.') }))
      .then(() => setUnsaved((u) => (u[card.id] === next ? Object.fromEntries(Object.entries(u).filter(([id]) => id !== card.id)) : u)))
  }

  return (
    <section aria-labelledby="customize-title" className="flex flex-col gap-5 rounded-[1.75rem] bg-card p-[1.125rem] lg:gap-[1.375rem] lg:p-[1.375rem]">
      <div className="flex items-center justify-between gap-2.5">
        <h2 id="customize-title" className="text-[1.0625rem] font-black">{tr('Customize')}</h2>
        <span className="flex min-w-0 items-center gap-1.5">
          {(look.color || design !== 'plain') && (
            <button type="button" onClick={() => { pick({}); done.current?.focus({ preventScroll: true }) }} className="min-h-12 min-w-0 truncate rounded-full px-3.5 text-sm font-extrabold hover:bg-pebble lg:min-h-10">{tr('Reset {0}', name)}</button>
          )}
          <button ref={done} type="button" data-focus="edit" onClick={onDone} className="min-h-12 shrink-0 rounded-full bg-blue px-5 text-sm font-black text-white lg:min-h-10">{tr('Done')}</button>
        </span>
      </div>

      <div role="group" aria-label={tr('What to customize')} className="grid grid-cols-5 gap-x-2 gap-y-3 lg:gap-x-3">
        {[undefined, ...cards].map((w) => {
          const on = w === card
          const label = w ? w.name : tr('Wallet')
          return (
            <button key={w?.id ?? 'wallet'} type="button" aria-pressed={on} aria-label={tr('Customize {0}', label)} title={label} onClick={() => onTarget(w?.id ?? 'wallet')}
              className={`flex min-w-0 flex-col items-center gap-2 text-[0.8125rem] ${on ? 'font-black' : 'font-semibold text-muted'}`}>
              <span className={`block w-full max-w-[6.5rem] rounded-[0.875rem] ${on ? RING : ''}`}>
                {w ? <span className="block aspect-[1.586] rounded-[inherit]" style={{ background: cardPaint(w, lookOf(w)).background }} /> : <MiniWallet {...mini} />}
              </span>
              <span className={NAME}>{label}</span>
            </button>
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-[1.375rem]">
        <div role="group" aria-label={tr('Preview')} className="mx-auto max-w-[18.75rem] min-w-0 flex-[1_1_13.125rem]">
          {card ? (
            <div className="flex aspect-[1.586] w-full flex-col justify-between rounded-[1.375rem] p-[1.125rem] text-xs font-extrabold shadow-[0_14px_24px_-16px_rgb(29_31_30/0.65)]" style={{ background: paint.background, color: paint.text }}>
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-[0.625rem] bg-current/20"><Icon name={walletIcon(card)} className="size-[1.0625rem]" /></span>
                <span className="min-w-0">
                  <span className="block truncate text-base leading-tight font-black">{card.name}</span>
                  <span className="block">{card.type === 'savings' ? tr('Savings') : tr('Spending')}</span>
                </span>
              </span>
              <span>
                <span className="block text-2xl leading-tight font-black tracking-[-0.02em] whitespace-nowrap">{amountOf(card)}</span>
                {card.interestRate && <span className="block">{tr('{0}% a year', card.interestRate)}</span>}
              </span>
            </div>
          ) : (
            <MiniWallet {...mini}>
              <span className="absolute bottom-[8%] left-[7%] flex flex-col text-[1.375rem] leading-tight font-black tracking-[-0.03em] whitespace-nowrap" style={{ color: paint.text }}>
                <span className="text-[0.6875rem] font-extrabold tracking-normal">{tr('Wallets')}</span>
                {total}
              </span>
            </MiniWallet>
          )}
        </div>

        <div role="group" aria-label={tr('Design')} className="flex min-w-0 flex-[2_1_18.125rem] flex-col gap-3">
          <span className={LABEL}>{tr('Design')}</span>
          <div className="grid grid-cols-4 gap-x-[0.6875rem] gap-y-3">
            {DESIGNS.map((d) => (
              <button key={d.id} type="button" aria-pressed={design === d.id} onClick={() => pick({ ...look, design: d.id === 'plain' ? undefined : d.id })}
                className={`flex min-w-0 flex-col items-center gap-[0.4375rem] text-xs ${design === d.id ? 'font-black' : 'font-semibold text-muted'}`}>
                <span className={`block h-[3.125rem] w-full rounded-[0.875rem] ${design === d.id ? RING : ''}`} style={{ background: paintOf({ ...look, design: d.id }, true).background }} />
                <span className={NAME}>{d.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div role="group" aria-label={tr('Color')} className="flex flex-col gap-3.5">
        <span className={LABEL}>{tr('Color')}</span>
        <div className="grid grid-cols-[repeat(auto-fill,3rem)] justify-between gap-x-3 gap-y-3.5 lg:grid-cols-[repeat(auto-fill,2.75rem)] lg:gap-x-[max(0.75rem,(100%-27.75rem)/9)]">
          {[{ hex: undefined, name: tr('Auto') }, ...LOOK_COLORS].map((c) => {
            const on = look.color?.toLowerCase() === c.hex?.toLowerCase()
            return (
              <button key={c.name} type="button" aria-pressed={on} aria-label={c.name} title={c.name} onClick={() => { setMixing(false); pick({ ...look, color: c.hex }) }}
                className={`size-12 rounded-full text-[0.8125rem] font-black lg:size-11 ${on ? RING : 'shadow-[inset_0_0_0_1px_rgb(255_255_255/0.16)]'}`} style={{ background: c.hex ?? auto.base, color: auto.text }}>
                {!c.hex && c.name}
              </button>
            )
          })}
          <button type="button" aria-pressed={!!custom} aria-expanded={mixing} aria-label={tr('Custom')} title={tr('Custom')} onClick={() => setMixing(!mixing)}
            className={`grid size-12 place-items-center rounded-full lg:size-11 ${custom ? RING : ''}`} style={{ background: RAINBOW }}>
            <span className="grid size-8 place-items-center rounded-full bg-card text-ink lg:size-7" style={custom ? { background: custom, color: paint.text } : undefined}><Icon name="palette" className="size-4" /></span>
          </button>
        </div>
        {mixing && <ColorMixer color={(look.color ?? LOOK_COLORS[0].hex).toLowerCase()} onTry={(color) => setTrying({ target: card?.id ?? 'wallet', color })} onPick={(color) => pick({ ...look, color })} />}
      </div>
    </section>
  )
}
