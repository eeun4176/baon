/* walletText.ts · How a wallet's type, place and amount are written on Home's cards, rows, the wallet pop-ups and the wallet picker. */
import type { Wallet } from '../ledger/ledger.ts'
import { walletGroup } from '../ui/brand.ts'
import { tr } from '../i18n/i18n.ts'

/** "Spending" or "Savings". */
export const kindOf = (w: Pick<Wallet, 'type'>) => (w.type === 'savings' ? tr('Savings') : tr('Spending'))

/** Where its money is: "On hand", "Bank" or "E-wallet"; '' for a wallet that is neither. */
export const placeOf = (w: Pick<Wallet, 'id' | 'name' | 'group'>) => ({ cash: tr('On hand'), ewallets: tr('E-wallet'), banks: tr('Bank'), other: '' })[walletGroup(w)]

/** Text size for an amount: smaller when it's long, so ₱9,999,999.99 still fits. */
export const amountSize = (text: string, [normal, long, longest]: [string, string, string]) => (text.length <= 8 ? normal : text.length <= 10 ? long : longest)
