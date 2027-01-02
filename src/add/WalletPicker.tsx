/*
 * WalletPicker.tsx · The wallet dropdown of Add entry and Add to Plan. Two looks: a pill that finishes the sentence under
 * the amount ("₱250 from Cash"), and a box for each side of a Move. Closed, it shows the balance, or what will be left
 * once an amount is typed. Open, every wallet has its own card color. Phones: the list is a small sheet over the keys.
 * Keyboard: arrows move, Enter picks, Esc closes only the list.
 */
import { useEffect, useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { walletIcon } from '../home/walletParts.ts'
import { kindOf } from '../home/walletText.ts'
import type { Wallet } from '../ledger/ledger.ts'
import { walletGroup } from '../ui/brand.ts'
import { Icon } from '../ui/kit.tsx'
import { useDropdown } from '../ui/useDropdown.ts'
import { cardPaint } from '../ui/walletLook.ts'
import type { WalletMoney } from './useWalletMoney.ts'
import { tr } from '../i18n/i18n.ts'

const ORDER = ['cash', 'ewallets', 'banks', 'other'] as const
const STEP: Record<string, number> = { ArrowDown: 2, ArrowUp: -2, ArrowRight: 1, ArrowLeft: -1 } // the list has two columns

/** What a wallet is, under its balance: "On hand", "Bank", "E-wallet · Savings". */
function placeOf(w: Wallet): string {
  const place = { cash: tr('On hand'), ewallets: tr('E-wallet'), banks: tr('Bank'), other: '' }[walletGroup(w)]
  if (!place) return kindOf(w)
  return w.type === 'savings' ? `${place} · ${kindOf(w)}` : place
}

/** Lets a long amount get smaller instead of being cut: its width in letters, for the font size below. */
const fit = (text: string) => ({ '--w': [...text].reduce((sum, c) => sum + (/[,. ]/.test(c) ? 0.3 : 0.62), 0.2).toFixed(2) }) as CSSProperties

/** A wallet's icon on its own card color; Cash has the color of its bill. No wallet: one that is about to be made. */
function Tile({ wallet, className }: { wallet?: Wallet; className: string }) {
  const paint = !wallet ? { background: 'var(--color-blue)', text: '#fff' } : walletGroup(wallet) === 'cash' ? { background: 'var(--cash-bill)', text: 'var(--cash-ink)' } : cardPaint(wallet)
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center ${className}`} style={{ background: paint.background, color: paint.text }}>
      <Icon name={wallet ? walletIcon(wallet) : 'plus'} className="size-[1.125rem] sm:size-5" />
    </span>
  )
}

/**
 * The dropdown. `word`: "from" or "into", for the pill; without it, it's a box. `money`: what's beside the picked one;
 * `balanceOf`: what each one shows in the list; `extra`: one more choice, for a wallet that doesn't exist yet;
 * `locked`: only shows which wallet it is.
 */
export function WalletPicker({ label, word, wallets, value, onChange, money, balanceOf, extra, alignRight = false, locked = false }: {
  label: string
  word?: string
  wallets: Wallet[]
  value: string
  onChange: (id: string) => void
  money: WalletMoney
  balanceOf: (w: Wallet) => string
  extra?: { id: string; name: string; text: string }
  alignRight?: boolean
  locked?: boolean
}) {
  const [open, setOpen, box] = useDropdown()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) (list.current?.querySelector<HTMLElement>('[aria-selected="true"]') ?? list.current?.querySelector<HTMLElement>('[role="option"]'))?.focus({ preventScroll: true })
  }, [open])

  const picked = wallets.find((w) => w.id === value)
  const name = picked?.name ?? (extra?.id === value ? extra.name : '')
  const sorted = ORDER.flatMap((group) => wallets.filter((w) => walletGroup(w) === group))
  const options = [
    ...sorted.map((w) => ({ id: w.id, wallet: w as Wallet | undefined, name: w.name, line: balanceOf(w), place: placeOf(w) })),
    ...(extra ? [{ id: extra.id, wallet: undefined, name: extra.name, line: '', place: extra.text }] : []),
  ]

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

  const tone = money.short ? 'text-trend-up' : 'text-muted'
  const over = money.changed ? money.money : label // the box: its label, until there's something to say
  const button = {
    type: 'button' as const, disabled: locked, onClick: () => setOpen(!open),
    'aria-haspopup': 'listbox' as const, 'aria-expanded': open, 'aria-label': `${label}: ${name}${money.money ? `, ${money.money}` : ''}`,
  }
  const arrow = !locked && <Icon name="chevron-down" className={`size-[1.125rem] shrink-0 text-muted transition-transform ${word ? '' : 'max-[21.875rem]:hidden'} ${open ? 'rotate-180' : ''}`} />

  return (
    // Not positioned on phones, so the list and its shade cover the whole sheet, not just this part.
    <div ref={box} onKeyDown={onKeyDown} className={word ? 'flex min-w-0 items-center justify-center gap-2 text-[0.9375rem] font-extrabold text-muted sm:relative' : 'min-w-0 flex-1 sm:relative'}>
      {word ? (
        <>
          <span aria-hidden="true">{word}</span>
          <button {...button} className={`flex h-[2.625rem] min-w-0 items-center gap-2 rounded-full bg-page pr-3 pl-[0.3125rem] whitespace-nowrap max-[21.875rem]:text-sm enabled:hover:brightness-98 sm:h-[2.875rem] sm:pl-1.5 ${open ? 'ring-[2.5px] ring-blue' : ''}`}>
            <Tile wallet={picked} className="size-8 rounded-full sm:size-[2.125rem]" />
            <b className="min-w-0 truncate font-black text-ink">{name}</b>
            {money.money && <span className={`shrink-0 text-sm max-[21.875rem]:text-[0.8125rem] ${tone}`}>{money.money}</span>}
            {arrow}
          </button>
        </>
      ) : (
        <button {...button} className={`flex h-13 w-full min-w-0 items-center gap-2 rounded-[1.1875rem] bg-page px-2 text-left hover:brightness-98 sm:h-[3.875rem] sm:gap-3 sm:rounded-[1.3125rem] sm:pr-3.5 sm:pl-2.5 ${open ? 'ring-[2.5px] ring-blue' : ''}`}>
          <Tile wallet={picked} className="size-9 rounded-xl max-[21.875rem]:size-8 sm:size-[2.625rem] sm:rounded-[0.875rem]" />
          <span className="@container flex min-w-0 flex-1 flex-col whitespace-nowrap">
            <span style={fit(over)} className={`text-[length:min(0.78125rem,calc(100cqw/var(--w)))] leading-4 font-extrabold ${tone}`}>{over}</span>
            <b className="truncate text-[0.9375rem] leading-tight font-black">{name}</b>
          </span>
          {arrow}
        </button>
      )}
      {open && (
        <>
          <div aria-hidden="true" onClick={close} className="absolute inset-0 z-10 animate-fade bg-black/40 sm:hidden" />
          <div ref={list} role="listbox" aria-label={label}
            className={`absolute z-20 overflow-y-auto overscroll-contain rounded-[1.625rem] bg-card p-3.5 text-ink shadow-2xl ring-1 ring-pebble-2 animate-rise max-sm:inset-x-2 max-sm:bottom-2 max-sm:max-h-[72%] sm:top-full sm:mt-2 sm:max-h-[min(22rem,50dvh)] sm:w-[26rem] ${word ? 'sm:left-1/2 sm:-ml-[13rem]' : alignRight ? 'sm:right-0' : 'sm:left-0'}`}>
            <strong aria-hidden="true" className="block px-1 pb-2.5 text-[0.9375rem] font-black">{label}</strong>
            <div className="grid grid-cols-2 gap-2">
              {options.map((o) => (
                <button key={o.id} type="button" role="option" aria-selected={o.id === value} aria-label={o.line ? `${o.name}, ${o.line}` : o.name} onClick={() => { onChange(o.id); close() }}
                  className={`flex min-w-0 items-center gap-[0.5625rem] rounded-[1.25rem] p-2.5 text-left sm:gap-[0.6875rem] sm:p-[0.6875rem] ${o.id === value ? 'bg-blue-tint inset-ring-[2.5px] inset-ring-blue' : 'bg-page hover:brightness-98'}`}>
                  <Tile wallet={o.wallet} className="size-[2.375rem] rounded-[0.8125rem] sm:size-[2.875rem] sm:rounded-[0.9375rem]" />
                  <span className="@container flex min-w-0 flex-1 flex-col whitespace-nowrap">
                    <b className="truncate text-[0.9375rem] leading-tight font-black">{o.name}</b>
                    {o.line && <span style={fit(o.line)} className="text-[length:min(0.875rem,calc(100cqw/var(--w)))] leading-[1.1875rem] font-extrabold text-muted">{o.line}</span>}
                    <small className="truncate text-xs leading-[0.9375rem] font-bold text-muted">{o.place}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
