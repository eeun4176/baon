/*
 * WalletCard.tsx · A wallet as a colored card (Me's wallet list and the wallet dialog's preview):
 * badge (BPI, G…) or icon, name, Spending/Savings, balance, an "≈ ₱X/mo" estimate if the student typed a rate
 * (shown only, never added), and the interest the bank really paid this year (Match my balance → Interest).
 * The color and badge come from ui/brand.ts.
 */
import { formatPeso } from '../ledger/money.ts'
import { interestEstimate, type Wallet } from '../ledger/ledger.ts'
import { walletStyle } from './brand.ts'
import { Icon } from './kit.tsx'
import { tr } from '../i18n/i18n.ts'

type Props = {
  wallet: Pick<Wallet, 'id' | 'name' | 'type' | 'color' | 'interestRate'>
  amount: number
  interest?: number // centavos earned this year
  big?: boolean // the dialog's preview
  onClick?: () => void
}

/** The card; a button when it can be opened. */
export function WalletCard({ wallet, amount, interest = 0, big = false, onClick }: Props) {
  const style = walletStyle(wallet)
  const kind = wallet.type === 'savings' ? tr('Savings') : tr('Spending')
  const { month } = interestEstimate(amount, wallet.interestRate) // only shown, never added to the balance
  const body = (
    <>
      <span className="flex items-start gap-2.5">
        <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-xl bg-white/20 font-black ${big ? 'size-12 text-base' : 'size-9 text-xs'}`}>
          {style.icon ? <Icon name={style.icon} className={big ? 'size-6' : 'size-5'} /> : style.badge}
        </span>
        <span className={`line-clamp-2 min-w-0 flex-1 font-black leading-tight ${big ? 'pt-2.5 text-lg' : 'pt-1.5 text-sm'}`}>{wallet.name || tr('Wallet preview')}</span>
        <span className="shrink-0 rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-extrabold">{kind}</span>
      </span>
      <span className={`flex flex-col ${big ? 'mt-10' : 'mt-4'}`}>
        <span className="text-[11px] font-extrabold opacity-80">{tr('Balance')}</span>
        <span className={`font-black tracking-[-0.02em] whitespace-nowrap ${big ? 'text-3xl' : 'text-xl'}`}>{formatPeso(amount)}</span>
        {month > 0 && <span className="text-[11px] font-extrabold opacity-90">{tr('≈ {0}/mo at {1}% · estimate', formatPeso(month), wallet.interestRate)}</span>}
        {interest > 0 && <span className="text-[11px] font-extrabold opacity-90">{tr('{0} interest this year', formatPeso(interest))}</span>}
      </span>
    </>
  )
  const className = `flex w-full flex-col rounded-[22px] text-left ${big ? 'min-h-44 p-5' : 'min-h-32 min-w-44 p-3.5'}`
  const look = { background: style.color, color: style.text }
  if (!onClick) return <div className={className} style={look}>{body}</div>
  return (
    <button type="button" onClick={onClick} style={look} aria-label={tr('Edit {0}, {1}', wallet.name, formatPeso(amount))} className={`${className} hover:brightness-95`}>
      {body}
    </button>
  )
}
