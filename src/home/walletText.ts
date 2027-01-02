/* walletText.ts · How a wallet's type and amount are written on Home's cards, rows and the wallet pop-ups. */
import type { Wallet } from '../ledger/ledger.ts'
import { tr } from '../i18n/i18n.ts'

/** "Spending" or "Savings". */
export const kindOf = (w: Pick<Wallet, 'type'>) => (w.type === 'savings' ? tr('Savings') : tr('Spending'))

/** Text size for an amount: smaller when it's long, so ₱9,999,999.99 still fits. */
export const amountSize = (text: string, [normal, long, longest]: [string, string, string]) => (text.length <= 8 ? normal : text.length <= 10 ? long : longest)
