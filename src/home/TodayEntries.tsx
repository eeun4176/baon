/*
 * TodayEntries.tsx · Home's "Today's entries": the latest 3, titled by category or kind, with what the
 * student typed and the time under it and the wallet on the right. Tapping one opens it for editing.
 * Beside the title: money out and in today, and the way to History. With none today, it offers to add one.
 */
import { Link } from 'react-router'
import { manilaDate } from '../budget/days.ts'
import { describe } from '../history/history.ts'
import type { Transaction, Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { useAddDialog } from '../shell/useAddDialog.ts'
import { Icon } from '../ui/kit.tsx'
import { CategoryTile } from './CategoryTile.tsx'
import { EmptyState, EntriesArt } from './EmptyState.tsx'
import { dayTotals } from './summary.ts'
import { walletIcon } from './walletParts.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const timeFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'Asia/Manila', hour: 'numeric', minute: '2-digit' })
const UTANG: Partial<Record<Transaction['kind'], string>> = { borrow: tr('Borrowed'), repay: tr('Paid back'), lend: tr('Lent'), collect: tr('Paid you back') }
const PILL = 'inline-flex h-[1.625rem] items-center rounded-full px-2.5 text-xs font-black whitespace-nowrap'

/** One entry. */
function Entry({ tx, wallets }: { tx: Transaction; wallets: Wallet[] }) {
  const { open } = useAddDialog()
  const full = describe(tx, wallets)
  const title = UTANG[tx.kind] ?? describe({ ...tx, note: undefined }, wallets).title // without its note, an entry is named by category or kind
  const time = timeFormat.format(new Date(tx.occurredAt))
  const moved = tx.kind === 'transfer' || tx.kind === 'save' || tx.kind === 'withdraw'
  const wallet = wallets.find((w) => w.id === tx.walletId)
  return (
    <li className="animate-rise">
      <button type="button" onClick={() => open(tx.id)} aria-label={tr('{0}, {1}, {2}, {3}. Tap to edit.', full.title, full.amount, full.detail, time)}
        className="flex w-full items-center gap-3.5 rounded-[1.25rem] bg-card py-2.5 pr-4 pl-2.5 text-left hover:shadow-sm active:scale-[0.99]!">
        <CategoryTile categoryId={tx.categoryId} source={tx.kind === 'income' ? tx.source ?? 'allowance' : undefined} icon={tx.kind === 'expense' || tx.kind === 'income' ? undefined : 'arrow-left-right'} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-black">{title}</span>
          <span className="truncate text-[0.8125rem] font-semibold text-muted">{[tx.person, tx.note, time].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="flex max-w-[50%] shrink-0 flex-col items-end">
          <span className={`font-black whitespace-nowrap ${full.amount.startsWith('+') ? 'text-trend-down' : ''}`}>{full.amount}</span>
          <span className="flex max-w-full items-center gap-1 text-[0.8125rem] font-semibold text-muted">
            {!moved && wallet && <Icon name={walletIcon(wallet)} className="size-3.5 shrink-0" />}
            <span className="truncate">{moved ? full.detail : wallet?.name ?? tr('Wallet')}</span>
          </span>
        </span>
      </button>
    </li>
  )
}

/** The "Today's entries" section. */
export function TodayEntries({ today }: { today: string }) {
  const { transactions, wallets } = useSession()
  const latest = transactions.filter((tx) => manilaDate(tx.occurredAt) === today).slice(-3).reverse()
  const total = dayTotals(transactions, today)
  return (
    <section aria-labelledby="entries-title" className="flex animate-rise flex-col gap-2.5 py-1">
      <div className="flex flex-wrap items-center justify-between gap-2 px-1.5">
        <h2 id="entries-title" className="text-[1.0625rem] font-black">{tr('Today’s entries')}</h2>
        <span className="flex items-center gap-1.5">
          {total.out > 0 && <span className={`${PILL} bg-trend-up/8 text-trend-up`}>−{formatPeso(total.out)}</span>}
          {total.in > 0 && <span className={`${PILL} bg-trend-down/10 text-trend-down`}>+{formatPeso(total.in)}</span>}
          <Link to="/history" aria-label={tr('See all entries')} title={tr('See all entries')} className="relative grid size-8 place-items-center rounded-full bg-card before:absolute before:-inset-2">
            <Icon name="arrow" className="size-4" />
          </Link>
        </span>
      </div>
      {latest.length ? (
        <ul className="flex flex-col gap-2">{latest.map((tx) => <Entry key={tx.id} tx={tx} wallets={wallets} />)}</ul>
      ) : (
        <EmptyState art={<EntriesArt />} title={tr('No entries yet today')} text={tr('Your first one starts your day.')}
          action={{ label: tr('Add entry'), icon: 'plus', to: '?add=1' }} className="rounded-[1.75rem] bg-card px-5 pt-6 pb-5" />
      )}
    </section>
  )
}
