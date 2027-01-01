/*
 * WalletSection.tsx · Home's wallet, in one of three states:
 *   closed     a stack of bills and cards in a pocket; hover or keyboard focus spreads them (index.css)
 *              without moving the page. Total, hide balances, Move money, Customize.
 *   open       Cash as a bill, then Banks / E-wallets / Other, as cards (grid) or rows (list). Groups fold;
 *              their totals stay. Missing banks or e-wallets show a dashed "Add" tile. Each balance can be hidden. On phones, Customize and grid/list are in a ⋮ menu.
 *   customize  CustomizeWallet.tsx; Done goes back to closed or open, whichever it came from.
 * All three stay in the page so they can animate; the ones not shown are inert (no Tab, no screen reader).
 * Grid/list, folded groups and hidden balances are saved in walletPrefs; after a reload it starts closed.
 */
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router'
import { balances, byBalance, type Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { walletGroup } from '../ui/brand.ts'
import { Icon, type IconName } from '../ui/kit.tsx'
import { useDropdown } from '../ui/useDropdown.ts'
import { cardPaint, pursePaint } from '../ui/walletLook.ts'
import { CustomizeWallet } from './CustomizeWallet.tsx'
import { Bill, Pocket } from './WalletArt.tsx'
import { backOf, SLIP_TILT, walletIcon } from './walletParts.ts'
import { allHidden, isHidden, MASK, toggleHidden, toggleHideAll } from './walletPrefs.ts'
import { tr } from '../i18n/i18n.ts'

const GROUPS = [['banks', tr('Banks')], ['ewallets', tr('E-wallets')], ['other', tr('Other')]] as const

// Round buttons. The invisible ::before makes the small ones a 44px target on phones.
const ROUND = 'relative grid shrink-0 place-items-center rounded-full before:absolute'
const SIZE = { sm: 'size-7 before:-inset-2.5', md: 'size-9 before:-inset-1.5', lg: 'size-10 before:-inset-1' }

/** A round icon button; `label` is its name and tooltip. */
function RoundButton({ label, icon, size = 'lg', iconClass = 'size-5', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; icon: IconName; size?: keyof typeof SIZE; iconClass?: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...props} className={`${ROUND} ${SIZE[size]} ${className}`}>
      <Icon name={icon} className={iconClass} />
    </button>
  )
}

/** "Move money": opens the Add dialog on Move. */
function MoveLink({ className }: { className: string }) {
  return (
    <Link to="?add=1&mode=transfer" state={{ modal: true }} aria-label={tr('Move money')} title={tr('Move money')} className={`${ROUND} ${SIZE.lg} ${className}`}>
      <Icon name="arrow-left-right" className="size-5" />
    </Link>
  )
}

/** Text size for an amount: smaller when it's long, so ₱9,999,999.99 still fits. */
const amountSize = (text: string, [normal, long, longest]: [string, string, string]) => (text.length <= 8 ? normal : text.length <= 10 ? long : longest)

// The open wallet's total shares its line with three buttons: smaller below 360px.
const OPEN_TOTAL: [string, string, string] = ['text-2xl min-[22.5rem]:text-[1.875rem]', 'text-xl min-[22.5rem]:text-[1.625rem]', 'text-[0.9375rem] min-[22.5rem]:text-xl']

/** "Spending" or "Savings". */
const kindOf = (w: Wallet) => (w.type === 'savings' ? tr('Savings') : tr('Spending'))

/** Home's wallet section. */
export function WalletSection() {
  const { wallets, transactions, walletPrefs: prefs, saveWalletPrefs } = useSession()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [target, setTarget] = useState('wallet') // what Customize changes: 'wallet' or a wallet's id
  const mode = editing ? 'edit' : open ? 'open' : 'closed'

  const all = balances(wallets, transactions)
  const shown = byBalance(wallets.filter((w) => !w.archived), all)
  const cash = shown.find((w) => walletGroup(w) === 'cash')
  const groups = GROUPS.map(([id, name]) => ({ id, name, items: shown.filter((w) => walletGroup(w) === id) })).filter((g) => g.items.length)
  const cards = groups.flatMap((g) => g.items)
  const missing = GROUPS.map(([id]) => id).filter((id) => id !== 'other' && !groups.some((g) => g.id === id))
  const layout = prefs.view === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(max(30%,10.375rem),1fr))] gap-3' : 'flex flex-col gap-2'

  const amountOf = (w: Wallet) => (isHidden(prefs, w.id) ? MASK : formatPeso(all.get(w.id) ?? 0))
  /** A sum still counts hidden wallets; it's masked only when every one of them is hidden. */
  const totalOf = (list: Wallet[], masked: boolean) => (masked ? MASK : formatPeso(list.reduce((s, w) => s + (all.get(w.id) ?? 0), 0)))
  const hideTotal = allHidden(prefs, shown.map((w) => w.id)) // also when the last visible one was removed in Me
  const total = totalOf(shown, hideTotal)
  const purse = pursePaint(prefs.look)

  // After a change, focus goes to a control of the new state. The page scrolls only if the wallet's top is above
  // the screen (Customize tapped on a low card), or the new state would open out of sight.
  const section = useRef<HTMLElement>(null)
  const lastMode = useRef(mode)
  useEffect(() => {
    if (lastMode.current === mode) return
    lastMode.current = mode
    section.current?.querySelector<HTMLElement>(`[data-focus="${mode}"]`)?.focus({ preventScroll: true })
    if (section.current && section.current.getBoundingClientRect().top < 0) section.current.scrollIntoView()
  }, [mode])

  const customize = (id: string) => {
    setTarget(id)
    setEditing(true)
  }

  const hideAllButton = (className: string) => (
    <RoundButton size="md" label={hideTotal ? tr('Show balances') : tr('Hide balances')} icon={hideTotal ? 'eye-off' : 'eye'} onClick={() => saveWalletPrefs(toggleHideAll({ ...prefs, hideAll: hideTotal }))} className={className} />
  )
  const hideButton = (w: Wallet, size: 'sm' | 'md', className = '') => {
    const hidden = isHidden(prefs, w.id)
    return (
      <RoundButton size={size} iconClass="size-[1.0625rem]" label={hidden ? tr('Show {0} balance', w.name) : tr('Hide {0} balance', w.name)} icon={hidden ? 'eye-off' : 'eye'}
        onClick={() => saveWalletPrefs(toggleHidden(prefs, w.id, shown.map((x) => x.id)))} className={className} />
    )
  }
  const fold = (state: typeof mode) => ({ className: 'fold', 'data-on': mode === state || undefined, inert: mode !== state })

  // Closed wallet: the front card is always at the same spot; the ones behind it are 13px higher each.
  const slips = cards.slice(0, SLIP_TILT.length)
  const other = prefs.view === 'grid' ? 'list' : 'grid'

  return (
    <section ref={section} aria-label={tr('Wallets')} className="animate-rise scroll-mt-4">
      {/* ── Closed ── */}
      <div {...fold('closed')}>
        <div>
          <div className="flex justify-center pt-[2.125rem] pb-[1.6875rem]">
            <div className="purse relative h-[14.625rem] w-full max-w-[25rem]">
              <span className="absolute inset-x-0 top-[2.875rem] bottom-0 rounded-[2.125rem]" style={{ background: backOf(purse) }} />
              <button type="button" onClick={() => setOpen(true)} aria-label={tr('Open wallet')} title={tr('Open wallet')} className="absolute inset-x-0 top-0 h-[8.625rem] text-left text-white active:scale-100!">
                {cash && [0, 1].map((i) => (
                  <span key={i} className="slip absolute inset-x-3.5 top-0 drop-shadow-[0_2px_3px_rgb(0_0_0/0.3)]" style={{ '--y': i ? '0.125rem' : '0.1875rem', '--dy': i ? '-2.5rem' : '-2.4375rem', '--t': i ? '1.4deg' : '-2.4deg', '--dt': i ? '-0.7deg' : '0.4deg' } as CSSProperties}>
                    <Bill />
                    {i === 1 && (
                      <span className="slip-label absolute inset-x-[3.75rem] top-[0.6875rem] flex justify-between gap-2 text-sm leading-tight font-black text-(--cash-ink)">
                        <span className="min-w-0 truncate rounded-md bg-(--cash-bill) px-1.5">{cash.name}</span>
                        <span className="rounded-md bg-(--cash-bill) px-1.5 whitespace-nowrap">{amountOf(cash)}</span>
                      </span>
                    )}
                  </span>
                ))}
                {slips.map((w, i) => {
                  const paint = cardPaint(w)
                  return (
                    <span
                      key={w.id}
                      className="slip absolute inset-x-[1.375rem] top-0 flex h-[8.125rem] items-start justify-between gap-2.5 overflow-hidden rounded-[1.125rem] px-4 py-2 text-sm leading-tight font-black shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12),0_-5px_14px_-8px_rgb(0_0_0/0.5)]"
                      style={{ background: paint.background, color: paint.text, '--y': `${4.125 - i * 0.8125}rem`, '--dy': `${1.4375 - i * 1.125}rem`, '--t': `${SLIP_TILT[i]}deg`, '--dt': `${-SLIP_TILT[i] / 2}deg`, '--delay': `${(slips.length - i) * 25}ms` } as CSSProperties}
                    >
                      <span className="slip-label flex min-w-0 items-center gap-2"><Icon name={walletIcon(w)} className="size-[1.0625rem] shrink-0" /><span className="truncate">{w.name}</span></span>
                      <span className="slip-label whitespace-nowrap">{amountOf(w)}</span>
                    </span>
                  )
                }).reverse()}
              </button>
              <div className="purse-front absolute inset-x-0 bottom-0" style={{ color: purse.text }}>
                <Pocket purse={purse} className="h-[8.8125rem] drop-shadow-[0_-10px_14px_rgb(0_0_0/0.28)]" />
                <RoundButton label={tr('Customize wallet and cards')} icon="palette" iconClass="size-4" size="md" onClick={() => customize('wallet')} className="absolute! right-6 bottom-[4.5rem] bg-current/12" />
                <div className="absolute inset-x-0 bottom-5 flex items-end justify-between gap-2.5 pr-[1.375rem] pl-[1.625rem]">
                  <div className="min-w-0">
                    <span className={`block text-[0.8125rem] font-extrabold ${prefs.look.color ? '' : 'opacity-75'}`}>{tr('Wallets')}</span>
                    <span className="flex items-center gap-1.5">
                      <span className={`leading-tight font-black tracking-[-0.03em] whitespace-nowrap ${amountSize(total, ['text-[2rem]', 'text-[clamp(1.125rem,6vw,1.5rem)]', 'text-[clamp(0.75rem,3.9vw,1.125rem)]'])}`}>{total}</span>
                      {hideAllButton(prefs.look.color ? '' : 'opacity-75')}
                    </span>
                  </div>
                  <span className="flex gap-2">
                    <MoveLink className="bg-current/12" />
                    <RoundButton data-focus="closed" label={tr('Show cards')} icon="chevron-down" onClick={() => setOpen(true)} className="bg-white text-[#1d1f1e]" />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Open ── */}
      <div {...fold('open')}>
        <div>
          <div className="flex flex-col gap-[1.125rem] py-1">
            <div className="flex items-end justify-between gap-2.5 px-1.5 lg:items-center">
              <div className="min-w-0">
                <span className="block text-[0.8125rem] font-extrabold text-muted">{tr('Wallets')}</span>
                <span className="flex items-center gap-1.5 max-lg:min-h-10">
                  <span className={`leading-tight font-black tracking-[-0.03em] whitespace-nowrap ${amountSize(total, OPEN_TOTAL)}`}>{total}</span>
                  {hideAllButton('text-muted')}
                </span>
              </div>
              {/* One row, in line with the total on phones. Customize and grid/list: a ⋮ menu on phones, buttons on desktop. */}
              <div className="flex shrink-0 items-center gap-2">
                <RoundButton label={tr('Customize wallet and cards')} icon="palette" onClick={() => customize(cards[0]?.id ?? 'wallet')} className="bg-card max-lg:hidden" />
                {/* key: starts closed each time the wallet opens */}
                <WalletMenu key={mode} view={other} onView={() => saveWalletPrefs({ ...prefs, view: other })} onCustomize={() => customize(cards[0]?.id ?? 'wallet')} />
                <MoveLink className="bg-card" />
                <div role="group" aria-label={tr('View')} className="hidden gap-0.5 rounded-full bg-pebble-2 p-1 lg:flex">
                  {(['grid', 'list'] as const).map((view) => (
                    <button key={view} type="button" aria-pressed={prefs.view === view} aria-label={view === 'grid' ? tr('Grid view') : tr('List view')} title={view === 'grid' ? tr('Grid view') : tr('List view')} onClick={() => saveWalletPrefs({ ...prefs, view })}
                      className={`grid h-8 w-9 place-items-center rounded-full ${prefs.view === view ? 'bg-card shadow-sm' : 'text-muted hover:text-ink'}`}>
                      <Icon name={view} className="size-[1.125rem]" />
                    </button>
                  ))}
                </div>
                <RoundButton data-focus="open" label={tr('Close wallet')} icon="chevron-up" onClick={() => setOpen(false)} className="bg-ink text-card" />
              </div>
            </div>

            {cash && <CashRow wallet={cash} amount={amountOf(cash)} list={prefs.view === 'list'}>{hideButton(cash, 'md', 'text-muted')}</CashRow>}

            {groups.map((g) => {
              const folded = prefs.folded.includes(g.id)
              return (
                <div key={g.id}>
                  <div className="flex items-center justify-between gap-2.5">
                    <button type="button" aria-expanded={!folded} onClick={() => saveWalletPrefs({ ...prefs, folded: folded ? prefs.folded.filter((f) => f !== g.id) : [...prefs.folded, g.id] })}
                      className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-1.5 text-[0.9375rem] font-black lg:min-h-9">
                      <Icon name="chevron-down" className={`size-[1.125rem] shrink-0 transition-transform ${folded ? '-rotate-90' : ''}`} />
                      {g.name}
                      <span className="grid h-[1.375rem] min-w-[1.375rem] place-items-center rounded-full bg-pebble-2 px-1.5 text-xs">{g.items.length}</span>
                    </button>
                    <span className="shrink-0 pr-1.5 text-[0.9375rem] font-black">{totalOf(g.items, g.items.every((w) => isHidden(prefs, w.id)))}</span>
                  </div>
                  <div className="fold" data-on={!folded || undefined} inert={folded}>
                    <div>
                      <ul className={`pt-2 ${layout}`}>
                        {g.items.map((w, i) => (
                          <li key={w.id} className="min-w-0">
                            {prefs.view === 'grid'
                              ? <CardTile wallet={w} amount={amountOf(w)} place={i} delay={90 + cards.indexOf(w) * 55} onCustomize={() => customize(w.id)}>{hideButton(w, 'sm')}</CardTile>
                              : <CardRow wallet={w} amount={amountOf(w)}>{hideButton(w, 'md', 'text-muted')}</CardRow>}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )
            })}

            {missing.length > 0 && (
              <div className={layout}>
                {missing.map((id) => (
                  <Link key={id} to="/me" className={`flex items-center justify-center gap-2 rounded-[1.25rem] border-[2.5px] border-dashed border-bar text-sm font-black text-muted hover:text-ink ${prefs.view === 'grid' ? 'aspect-[1.586] flex-col' : 'min-h-14'}`}>
                    <span className={`grid place-items-center text-blue ${prefs.view === 'grid' ? 'size-9 rounded-full bg-card' : ''}`}><Icon name="plus" className="size-[1.1875rem]" /></span>
                    {id === 'banks' ? tr('Add a bank') : tr('Add an e-wallet')}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Customize ── */}
      <div {...fold('edit')}>
        <div>
          <CustomizeWallet cards={cards} amountOf={amountOf} total={total} target={target} onTarget={setTarget} onDone={() => setEditing(false)} />
        </div>
      </div>
    </section>
  )
}

/** Phone: the ⋮ button and its menu. `view` is the one to switch to. */
function WalletMenu({ view, onView, onCustomize }: { view: 'grid' | 'list'; onView: () => void; onCustomize: () => void }) {
  const [open, setOpen, box] = useDropdown()
  const item = (icon: IconName, text: string, onPick: () => void) => (
    <button type="button" onClick={() => { box.current?.querySelector('button')?.focus(); setOpen(false); onPick() }} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 font-extrabold hover:bg-page">
      <Icon name={icon} className="size-5" /> {text}
    </button>
  )
  return (
    <div ref={box} className="relative lg:hidden">
      <RoundButton label={tr('Wallet options')} icon="dots-vertical" aria-haspopup="true" aria-expanded={open} onClick={() => setOpen(!open)} className="bg-card" />
      {open && (
        <div className="absolute top-full right-0 z-30 mt-2 w-44 animate-rise rounded-2xl border border-pebble bg-card p-2 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.3)]">
          {item('palette', tr('Customize'), onCustomize)}
          {item(view, view === 'grid' ? tr('Grid view') : tr('List view'), onView)}
        </div>
      )}
    </div>
  )
}

type PartProps = { wallet: Wallet; amount: string; children: ReactNode } // children: the hide button

/** Cash: a pile of bills, not a card. `list` = the smaller row. */
function CashRow({ wallet, amount, list, children }: PartProps & { list: boolean }) {
  return (
    <div className={`flex items-center rounded-[1.25rem] ${list ? 'gap-3.5 py-2.5 pr-2.5 pl-3' : 'gap-3.5 py-4 pr-3 pl-4 lg:gap-[1.125rem] lg:pl-5'}`} style={{ background: 'var(--cash-bg)' }}>
      <span aria-hidden="true" className={`relative shrink-0 ${list ? 'w-13' : 'w-[clamp(4.5rem,24%,9.125rem)]'}`}>
        {['absolute inset-0 -rotate-7', 'absolute inset-0 rotate-5', 'relative -rotate-1'].map((pose) => <Bill key={pose} className={`${pose} drop-shadow-[0_2px_3px_rgb(18_60_35/0.28)]`} />)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span title={wallet.name} className={`truncate font-black ${list ? 'text-[0.9375rem]' : ''}`}>{wallet.name}</span>
        <span className={`truncate font-semibold text-muted ${list ? 'text-xs' : 'text-[0.8125rem]'}`}>{tr('On hand')}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span className={`font-black whitespace-nowrap ${list ? 'text-[0.9375rem]' : `tracking-[-0.02em] ${amountSize(amount, ['text-2xl', 'text-xl', 'text-base'])}`}`}>{amount}</span>
        {children}
      </span>
    </div>
  )
}

/** Grid view: one wallet as a card. `place` in its group and `delay` (ms) shape how it flies in. */
function CardTile({ wallet, amount, place, delay, onCustomize, children }: PartProps & { place: number; delay: number; onCustomize: () => void }) {
  const paint = cardPaint(wallet)
  const label = tr('Customize {0}', wallet.name)
  return (
    <article
      className="wallet-card group relative flex aspect-[1.586] flex-col justify-between overflow-hidden rounded-[1.25rem] p-3.5 shadow-[0_14px_24px_-16px_rgb(29_31_30/0.65)]"
      style={{ background: paint.background, color: paint.text, '--from-x': `${(1 - (place % 3)) * 104}%`, '--tilt': `${[-9, 6, -5][place % 3]}deg`, '--delay': `${delay}ms` } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-[0.5625rem] bg-current/20"><Icon name={walletIcon(wallet)} className="size-[0.9375rem]" /></span>
          <span className="min-w-0">
            <span title={wallet.name} className="block truncate text-sm leading-tight font-black">{wallet.name}</span>
            <span className="block text-[0.6875rem] leading-tight font-extrabold">{kindOf(wallet)}</span>
          </span>
        </span>
        {/* Shown on hover or focus; always on touch screens. */}
        <RoundButton size="sm" label={label} icon="palette" iconClass="size-[0.9375rem]" onClick={onCustomize} className="bg-current/20 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100" />
      </div>
      <div>
        <span className="flex items-center gap-1">
          <span className={`leading-tight font-black tracking-[-0.02em] whitespace-nowrap ${amountSize(amount, ['text-[1.375rem]', 'text-lg', 'text-sm'])}`}>{amount}</span>
          <span className="-my-1">{children}</span>
        </span>
        {wallet.interestRate && <span className="block text-[0.6875rem] leading-tight font-extrabold">{tr('{0}% a year', wallet.interestRate)}</span>}
      </div>
    </article>
  )
}

/** List view: one wallet as a row. */
function CardRow({ wallet, amount, children }: PartProps) {
  const paint = cardPaint(wallet)
  return (
    <div className="flex items-center gap-3 rounded-[1.25rem] bg-card py-2.5 pr-2.5 pl-3">
      <span aria-hidden="true" className="grid h-[2.125rem] w-13 shrink-0 place-items-center rounded-[0.625rem]" style={{ background: paint.background, color: paint.text }}><Icon name={walletIcon(wallet)} className="size-4" /></span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span title={wallet.name} className="truncate text-[0.9375rem] font-black">{wallet.name}</span>
        <span className="text-xs font-semibold text-muted">{kindOf(wallet)}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-[0.9375rem] font-black whitespace-nowrap">{amount}</span>
        {wallet.interestRate && <span className="text-[0.6875rem] font-semibold text-muted">{tr('{0}% a year', wallet.interestRate)}</span>}
      </span>
      {children}
    </div>
  )
}
