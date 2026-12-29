/*
 * WalletTile.tsx · One wallet as Home shows it (Home v2 design):
 *   WalletChip  phones: small tile for a sideways-scrolling row (badge + name, amount)
 *   WalletTile  desktop: badge box, name, amount
 * The badge is the wallet's card look in small (ui/brand.ts: BPI, G… or an icon, on its color).
 * Savings gets a dashed border: it's kept apart from spendable money. Me shows full cards (WalletCard).
 */
import type { Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { walletStyle } from './brand.ts'
import { Icon } from './kit.tsx'
import { tr } from '../i18n/i18n.ts'

/** The wallet's badge letters or icon on its card color. */
function Badge({ wallet, className }: { wallet: Wallet; className: string }) {
  const style = walletStyle(wallet)
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center font-black ${className}`} style={{ background: style.color, color: style.text }}>
      {style.icon ? <Icon name={style.icon} className="size-[60%]" /> : style.badge}
    </span>
  )
}

/** Screen readers hear what the dashed border shows. */
const SavingsNote = ({ wallet }: { wallet: Wallet }) => (wallet.type === 'savings' ? <span className="sr-only">{tr(' · Not counted as spendable')}</span> : null)

/** Phone tile for a sideways-scrolling row. */
export function WalletChip({ wallet, amount }: { wallet: Wallet; amount: number }) {
  const savings = wallet.type === 'savings'
  return (
    // relative: keeps the hidden screen-reader note inside a scrolling row (else it widens the whole page)
    <div className={`relative flex h-full min-w-28 flex-col gap-1 rounded-[18px] ${savings ? 'border-2 border-dashed border-bar bg-card px-2.5 py-2' : 'bg-page px-3 py-2.5'}`}>
      <span className="flex items-center gap-1.5 text-xs font-extrabold whitespace-nowrap text-muted">
        <Badge wallet={wallet} className="size-5 rounded-md text-[8px]" />
        {wallet.name}<SavingsNote wallet={wallet} />
      </span>
      <span className="text-[1.0625rem] font-black tracking-[-0.02em] whitespace-nowrap">{formatPeso(amount)}</span>
    </div>
  )
}

/** Desktop tile: badge on top, name, amount. */
export function WalletTile({ wallet, amount }: { wallet: Wallet; amount: number }) {
  const savings = wallet.type === 'savings'
  return (
    <div className={`relative flex h-full w-full min-w-0 flex-col items-start gap-2 rounded-[20px] ${savings ? 'border-2 border-dashed border-bar bg-card px-3 py-2.5' : 'bg-page px-3.5 py-3'}`}>
      <Badge wallet={wallet} className="size-[2.125rem] rounded-xl text-[11px]" />
      <span className="flex w-full min-w-0 flex-col">
        <span className="truncate text-[0.8125rem] font-extrabold text-muted">{wallet.name}</span>
        <span className="text-[1.1875rem] font-black tracking-[-0.02em] whitespace-nowrap">{formatPeso(amount)}</span>
        <SavingsNote wallet={wallet} />
      </span>
    </div>
  )
}
