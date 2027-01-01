/*
 * WalletPicker.tsx · The wallet dropdown of the Add window (Pay from, Put it in, From, To).
 * Above it: the label and what the wallet will have after this entry. Each wallet shows the card color and
 * design picked in Customize. Phones: the list opens as a small sheet over the number pad.
 * Keyboard: arrows move, Enter picks, Esc closes only the list.
 */
import { useEffect, useRef, type KeyboardEvent } from 'react'
import type { Wallet } from '../ledger/ledger.ts'
import { walletIcon } from '../home/walletParts.ts'
import { walletGroup } from '../ui/brand.ts'
import { Icon } from '../ui/kit.tsx'
import { useDropdown } from '../ui/useDropdown.ts'
import { cardPaint } from '../ui/walletLook.ts'
import { tr } from '../i18n/i18n.ts'

const GROUPS = [['cash', tr('Cash')], ['ewallets', tr('E-wallets')], ['banks', tr('Banks')], ['other', tr('Other')]] as const

/** A wallet as a tiny card; Cash has the color of its bill. */
function Chip({ wallet }: { wallet: Wallet }) {
  const paint = walletGroup(wallet) === 'cash' ? { background: 'var(--cash-bill)', text: 'var(--cash-ink)' } : cardPaint(wallet)
  return (
    <span aria-hidden="true" className="grid h-6 w-8 shrink-0 place-items-center rounded-lg sm:h-7 sm:w-10 sm:rounded-[0.625rem]" style={{ background: paint.background, color: paint.text }}>
      <Icon name={walletIcon(wallet)} className="size-[0.9375rem]" />
    </span>
  )
}

/** The dropdown. `money`: what's shown above it (red when `short`); `balanceOf`: what each wallet shows in the list. */
export function WalletPicker({ label, wallets, value, onChange, money, short = false, balanceOf, alignRight = false }: {
  label: string
  wallets: Wallet[]
  value: Wallet | undefined
  onChange: (id: string) => void
  money: string
  short?: boolean
  balanceOf: (w: Wallet) => string
  alignRight?: boolean
}) {
  const [open, setOpen, box] = useDropdown()
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>('[aria-selected="true"], [role="option"]')?.focus({ preventScroll: true })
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
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const options = [...list.current!.querySelectorAll<HTMLElement>('[role="option"]')]
    options[(options.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].focus()
  }

  return (
    // Not positioned on phones, so the list and its shade cover the whole sheet, not just this box.
    <div ref={box} onKeyDown={onKeyDown} className="min-w-0 flex-1 sm:relative">
      <div className="mb-1.5 flex items-baseline gap-2 text-sm whitespace-nowrap sm:mb-2.5">
        <span className="font-extrabold text-muted">{label}</span>
        <span className={`truncate text-[0.8125rem] font-black sm:text-sm ${short ? 'text-trend-up' : ''}`}>{money}</span>
      </div>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${value?.name ?? ''}, ${money}`} onClick={() => setOpen(!open)}
        className={`flex h-11.5 w-full min-w-0 items-center gap-2 rounded-[1.0625rem] bg-page pr-3 pl-2 text-left sm:h-13.5 sm:gap-2.5 sm:rounded-[1.1875rem] ${open ? 'ring-[2.5px] ring-blue' : ''}`}>
        {value && <Chip wallet={value} />}
        <span className="min-w-0 flex-1 truncate text-[0.9375rem] font-black sm:text-base">{value?.name}</span>
        <Icon name="chevron-down" className={`size-4 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <>
          <div aria-hidden="true" onClick={close} className="absolute inset-0 z-10 animate-fade bg-black/40 sm:hidden" />
          <div ref={list} role="listbox" aria-label={label}
            className={`absolute z-20 overflow-y-auto bg-card max-sm:inset-x-2 max-sm:bottom-2 max-sm:max-h-[72%] max-sm:animate-rise max-sm:rounded-[1.625rem] max-sm:p-2.5 sm:top-full sm:mt-2 sm:max-h-80 sm:w-max sm:max-w-80 sm:min-w-[max(100%,15.625rem)] sm:animate-rise sm:rounded-[1.375rem] sm:p-2 sm:shadow-2xl sm:ring-1 sm:ring-pebble-2 ${alignRight ? 'sm:right-0' : 'sm:left-0'}`}>
            <span aria-hidden="true" className="block px-2.5 pt-1 pb-1.5 text-[1.0625rem] font-black sm:hidden">{label}</span>
            {GROUPS.map(([id, name]) => {
              const items = wallets.filter((w) => walletGroup(w) === id)
              return items.length > 0 && (
                <div key={id} role="group" aria-label={name}>
                  <span aria-hidden="true" className="block px-2.5 pt-2 pb-1 text-xs font-extrabold text-muted">{name}</span>
                  {items.map((w) => (
                    <button key={w.id} type="button" role="option" aria-selected={w === value} onClick={() => { onChange(w.id); close() }}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-[0.9375rem] py-1.5 pr-2.5 pl-2 text-left text-[0.9375rem] font-black ${w === value ? 'bg-blue-tint text-blue' : 'hover:bg-page focus-visible:bg-page'}`}>
                      <Chip wallet={w} />
                      <span className="min-w-0 flex-1 truncate">{w.name}</span>
                      <span className={`shrink-0 text-[0.8125rem] font-extrabold ${w === value ? '' : 'text-muted'}`}>{balanceOf(w)}</span>
                    </button>
                  ))}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
