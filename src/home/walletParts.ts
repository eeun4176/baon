/*
 * walletParts.ts · Small shared pieces of Home's wallet: the icon of a wallet, and how the closed
 * wallet (also drawn small in Customize) is stacked.
 */
import type { Wallet } from '../ledger/ledger.ts'
import { walletGroup, type WalletGroup } from '../ui/brand.ts'
import type { IconName } from '../ui/kit.tsx'
import type { Paint } from '../ui/walletLook.ts'

const ICON: Record<WalletGroup, IconName> = { cash: 'banknote', banks: 'bank', ewallets: 'phone', other: 'wallet' }

/** Icon for a wallet, by its group: a bill, a bank, a phone or a plain wallet. */
export const walletIcon = (w: Pick<Wallet, 'id' | 'name' | 'group'>): IconName => ICON[walletGroup(w)]

/** Tilt in degrees of each card drawn in a closed wallet, front first; more cards would hide each other. */
export const SLIP_TILT = [1.2, -1.4, 1.3, -1.5]

/** The wallet's back as a CSS background: its color, darker. */
export const backOf = (purse: Paint) => `linear-gradient(rgb(0 0 0 / 0.38), rgb(0 0 0 / 0.38)), ${purse.base}`
