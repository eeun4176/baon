/*
 * walletForm.ts · The checks shared by the Add wallet and Edit wallet pop-ups: the name, a second wallet at the same
 * bank, and the yearly interest.
 */
import { MAX_RATE, type Wallet } from '../ledger/ledger.ts'
import { sameBrand, sameName } from '../ui/brand.ts'
import { tr } from '../i18n/i18n.ts'

/** A typed name without extra spaces. */
export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ')

/** Why the form can't be saved, or null. `others`: the other wallets in use. */
export function walletProblem(name: string, rate: number | undefined, others: Wallet[]): string | null {
  if (!name) return tr('Name it after your bank or e-wallet, e.g. BPI.')
  if (others.some((w) => sameName(w.name, name))) return tr('You already have a wallet with that name.')
  if (rate && rate > MAX_RATE) return tr('Interest is a yearly rate up to {0}%. Check your bank app.', MAX_RATE)
  return null
}

/** A wallet at the same bank under another name ("MariBank Savings" next to "MariBank"): usually a mistake, sometimes a real second account. */
export const sameBank = (name: string, others: Wallet[]): Wallet | undefined => others.find((w) => sameBrand(w.name, name))
