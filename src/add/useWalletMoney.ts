/*
 * useWalletMoney.ts · What the wallet picker shows beside a wallet: its balance, or what it will have once the amount
 * being typed moves in or out. Balances hidden on Home stay hidden here.
 */
import { isHidden, MASK } from '../home/walletPrefs.ts'
import { balances, type Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { tr } from '../i18n/i18n.ts'

/** The text beside a wallet. `changed`: it's what will be left, not the balance; `short`: the wallet doesn't have enough. */
export interface WalletMoney {
  money: string
  changed?: boolean
  short?: boolean
}

/** `exceptId`: an entry being fixed, left out of the balances. */
export function useWalletMoney(exceptId?: string) {
  const { wallets, transactions, walletPrefs } = useSession()
  const before = balances(wallets, transactions.filter((t) => t.id !== exceptId))

  /** A wallet's balance, unless the student hid it on Home. */
  const balanceOf = (w: Wallet) => (isHidden(walletPrefs, w.id) ? MASK : formatPeso(before.get(w.id) ?? 0))

  /** Its balance, or what it will have once `centavos` go in (1) or out (-1). */
  function moneyAfter(w: Wallet | undefined, sign: 1 | -1, centavos: number | null): WalletMoney {
    if (!w) return { money: '' }
    if (!centavos || isHidden(walletPrefs, w.id)) return { money: balanceOf(w) }
    const after = (before.get(w.id) ?? 0) + sign * centavos
    if (after < 0) return { money: tr('Short by {0}', formatPeso(-after)), changed: true, short: true }
    return { money: sign < 0 ? tr('{0} left', formatPeso(after)) : tr('{0} after', formatPeso(after)), changed: true }
  }

  return { before, balanceOf, moneyAfter }
}
