/*
 * MoneyCards.tsx · Home's money cards:
 *   EntriesCard today's entries, newest first, under a daily summary line (phone: "See all N" link)
 *   WalletsCard total + each wallet (phone: sideways row; desktop: header row + top 4 tiles)
 */
import { useState } from 'react'
import { Link } from 'react-router'
import { manilaDate } from '../budget/days.ts'
import type { SafeToSpend } from '../budget/safeToSpend.ts'
import { daySummary } from './summary.ts'
import { TxRow } from '../history/TxRow.tsx'
import { balances, byBalance } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { WalletChip, WalletTile } from '../ui/WalletTile.tsx'
import { tr } from '../i18n/i18n.ts'

const title = 'text-base font-black lg:text-lg'
const link = 'text-[0.8125rem] font-extrabold text-blue hover:underline lg:text-sm'

/** Today's entries (stretches on desktop so both columns end together), with the daily summary line under the title. */
export function EntriesCard({ today, result }: { today: string; result: SafeToSpend }) {
  const { transactions, wallets } = useSession()
  const list = transactions.filter((tx) => manilaDate(tx.occurredAt) === today).reverse()
  return (
    <section aria-labelledby="entries-title" className="flex animate-rise flex-col rounded-[26px] bg-card p-[1.125rem] lg:flex-1 lg:rounded-[32px] lg:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="entries-title" className={title}>{tr('Today’s entries')}</h2>
        {list.length > 5 && <Link to="/history" className={`${link} lg:hidden`}>{tr('See all {0}', list.length)}</Link>}
      </div>
      {list.length > 0 && <p className="pb-1 text-sm font-semibold text-muted">{daySummary(result, transactions)}</p>}
      {list.length ? (
        <ul className="-mx-2 divide-y divide-page">
          {list.slice(0, 5).map((tx, i) => <TxRow key={tx.id} tx={tx} wallets={wallets} index={i} />)}
        </ul>
      ) : (
        <p className="my-auto py-3 font-semibold text-muted">{tr('Nothing logged today yet.')}</p>
      )}
      {list.length > 5 && <Link to="/history" className={`mt-auto hidden pt-2.5 lg:inline ${link}`}>{tr('See all {0} in History', list.length)}</Link>}
    </section>
  )
}

/**
 * Wallets (under Today's entries, in the left column on desktop). Phone: total, Move, and a sideways row of wallets.
 * Desktop: "Wallets", the total, the wallet count and spendable money, Move money and Manage in one row;
 * under it the top 4 wallets as tiles (+N more shows the rest, Less hides them).
 */
export function WalletsCard() {
  const { wallets, transactions } = useSession()
  const [open, setOpen] = useState(false)
  const all = balances(wallets, transactions)
  const shown = byBalance(wallets.filter((w) => !w.archived), all)
  const sum = (list: typeof shown) => list.reduce((s, w) => s + all.get(w.id)!, 0)
  const spendable = sum(shown.filter((w) => w.type === 'spending'))
  const TOP = 4
  const hidden = shown.length - TOP
  const move = { to: '?add=1&mode=transfer', state: { modal: true } }

  return (
    <section aria-label={tr('Wallets')} className="animate-rise">
      {/* Phone */}
      <div className="flex flex-col gap-2.5 rounded-[26px] bg-card py-3.5 pl-3.5 lg:hidden">
        <div className="flex items-center justify-between gap-2 pr-3.5">
          <div className="flex min-w-0 items-baseline gap-2">
            <h2 className="text-[0.9375rem] font-black">{tr('Wallets')}</h2>
            <span key={spendable} className="animate-pop truncate text-xl font-black tracking-[-0.02em]">{formatPeso(spendable)}</span>
          </div>
          <Link {...move} aria-label={tr('Move money')} title={tr('Move money')} className="grid size-8 shrink-0 place-items-center rounded-xl text-blue hover:bg-page">
            <Icon name="arrow-left-right" className="size-5" />
          </Link>
        </div>
        {/* tabIndex: the row scrolls sideways, so keyboard users must be able to reach it */}
        <ul tabIndex={0} aria-label={tr('Wallets')} className="flex gap-2 overflow-x-auto rounded-r-[18px] pr-3.5 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-blue">
          {shown.map((w) => <li key={w.id} className="shrink-0"><WalletChip wallet={w} amount={all.get(w.id)!} /></li>)}
        </ul>
      </div>

      {/* Desktop (web Home v2): header row with the total and buttons, then the top 4 tiles + "+N more". */}
      <div className="hidden flex-col gap-3.5 rounded-[32px] bg-card px-[1.375rem] py-5 lg:flex">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h2 className="text-lg font-black">{tr('Wallets')}</h2>
            <p key={sum(shown)} className="animate-pop text-[1.625rem] leading-tight font-black tracking-[-0.03em]">{formatPeso(sum(shown))}</p>
            <p className="text-[0.8125rem] font-semibold text-muted">{tr('{0} wallets · {1} spendable', shown.length, formatPeso(spendable))}</p>
          </div>
          <div className="flex gap-2">
            <Link {...move} aria-label={tr('Move money')} title={tr('Move money')} className="grid size-10 place-items-center rounded-xl text-blue hover:bg-page">
              <Icon name="arrow-left-right" className="size-5" />
            </Link>
            <Link to="/me" className="flex h-10 items-center justify-center rounded-full bg-page px-3.5 text-sm font-extrabold hover:bg-pebble">{tr('Manage')}</Link>
          </div>
        </div>
        {/* Closed: the top 4 tiles + "+N more" in one row. Open: every wallet, as many per row as fit, then Less. */}
        <ul className={`grid min-w-0 gap-2.5 ${open ? 'grid-cols-[repeat(auto-fill,minmax(9.375rem,1fr))]' : hidden > 0 ? 'grid-cols-[repeat(4,minmax(0,1fr))_4.75rem]' : 'grid-flow-col auto-cols-fr'}`}>
          {(open ? shown : shown.slice(0, TOP)).map((w) => <li key={w.id} className="min-w-0"><WalletTile wallet={w} amount={all.get(w.id)!} /></li>)}
          {hidden > 0 && (
            <li>
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-full min-h-16 w-full flex-col items-center justify-center rounded-[20px] bg-blue-tint text-blue hover:brightness-95">
                {open
                  ? <span className="text-sm font-extrabold">{tr('Less|show fewer')}</span>
                  : <><span className="text-[1.0625rem] font-black text-ink">+{hidden}</span><span className="text-xs font-extrabold">{tr('more|wallets')}</span></>}
              </button>
            </li>
          )}
        </ul>
      </div>
    </section>
  )
}
