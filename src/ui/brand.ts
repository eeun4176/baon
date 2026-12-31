/*
 * brand.ts · Wallet cards: guesses the bank or e-wallet from the name the student typed, so a wallet
 * named "BPI Savings" gets a "BPI" badge on a BPI-like red. Offline and local: no logos, no network.
 * Colors are card data (stored on the wallet when the student picks one), not theme tokens,
 * so they're hex here; card text is picked white or dark for contrast on any of them.
 */
import type { Wallet } from '../ledger/ledger.ts'

/** Where a wallet is listed on Home. */
export type WalletGroup = 'cash' | 'banks' | 'ewallets' | 'other'

type Brand = { badge: string; color: string; group: 'banks' | 'ewallets'; aliases: string[]; savings?: true } // savings: mostly where students keep ipon

/** Philippine banks and e-wallets students use. Colors are close to each brand's, not exact. */
const BRANDS: Brand[] = [
  { badge: 'G', color: '#0070E0', group: 'ewallets', aliases: ['gcash'] },
  { badge: 'GS', color: '#0070E0', group: 'ewallets', aliases: ['gsave'], savings: true },
  { badge: 'M', color: '#00A859', group: 'ewallets', aliases: ['maya', 'paymaya'] },
  { badge: 'GT', color: '#01A3A4', group: 'banks', aliases: ['gotyme'] },
  { badge: 'Mari', color: '#EE6A24', group: 'banks', aliases: ['maribank'], savings: true },
  { badge: 'Sea', color: '#EE6A24', group: 'banks', aliases: ['seabank'], savings: true },
  { badge: 'BPI', color: '#B11116', group: 'banks', aliases: ['bpi'] },
  { badge: 'BDO', color: '#0033A0', group: 'banks', aliases: ['bdo'] },
  { badge: 'MB', color: '#003DA5', group: 'banks', aliases: ['metrobank'] },
  { badge: 'LBP', color: '#1B7A3E', group: 'banks', aliases: ['landbank', 'lbp'] },
  { badge: 'PNB', color: '#0A2D6E', group: 'banks', aliases: ['pnb'] },
  { badge: 'UB', color: '#E8661C', group: 'banks', aliases: ['unionbank'] },
  { badge: 'SB', color: '#0089C7', group: 'banks', aliases: ['securitybank'] },
  { badge: 'RCBC', color: '#00539B', group: 'banks', aliases: ['rcbc'] },
  { badge: 'CIMB', color: '#D71920', group: 'banks', aliases: ['cimb'], savings: true },
  { badge: 'T', color: '#6B2BD9', group: 'banks', aliases: ['tonik'], savings: true },
  { badge: 'SP', color: '#EE4D2D', group: 'ewallets', aliases: ['shopeepay'] },
  { badge: 'C', color: '#1E5EFF', group: 'ewallets', aliases: ['coinsph', 'coins'] },
  { badge: 'CBC', color: '#C8102E', group: 'banks', aliases: ['chinabank'] },
  { badge: 'EW', color: '#5E2A84', group: 'banks', aliases: ['eastwest'] },
  { badge: 'PS', color: '#003B7A', group: 'banks', aliases: ['psbank'] },
]

/** Colors the student can pick for any wallet. */
export const CARD_COLORS = ['#1E5EFF', '#1B7A3E', '#C8102E', '#F5A524', '#6B2BD9', '#01A3A4', '#D6336C', '#30343B'] as const

const CASH_COLOR = '#1B7A3E'
const SAVINGS_COLOR = '#D6336C'
const OTHER_COLOR = '#30343B'

/** Lowercase words of a name: "G-Cash Savings" → ["g", "cash", "savings"]. */
const words = (name: string) => name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)

/**
 * The bank or e-wallet a wallet name points to, or null. A short alias ("bpi") must be a whole word,
 * so "Club fund" isn't UnionBank; a long one ("securitybank") may be written with spaces.
 */
export function detectBrand(name: string): { badge: string; color: string } | null {
  const brand = findBrand(name)
  return brand ? { badge: brand.badge, color: brand.color } : null
}

/** True for one name written two ways: "Mari Bank", "mari-bank" and "MariBank" (spaces, dashes and capitals ignored). */
export function sameName(a: string, b: string): boolean {
  return words(a).join('') === words(b).join('')
}

/** True when both names point to the same bank or e-wallet ("MariBank Savings" and "MariBank"); false if neither is one. */
export function sameBrand(a: string, b: string): boolean {
  const brand = findBrand(a)
  return !!brand && brand === findBrand(b)
}

/** The brand entry a name matches (see detectBrand). */
function findBrand(name: string): Brand | undefined {
  const parts = words(name)
  const joined = parts.join('')
  return BRANDS.find((b) => b.aliases.some((a) => parts.includes(a) || (a.length >= 5 && joined.includes(a))))
}

/** The group a wallet is listed in: Cash by its id (it can be renamed), the rest by the brand in the name. */
export function walletGroup(w: Pick<Wallet, 'id' | 'name'>): WalletGroup {
  return w.id === 'cash' ? 'cash' : findBrand(w.name)?.group ?? 'other'
}

/**
 * Spending or Savings, guessed from the name: the words ("BPI Savings", "Ipon", "Alkansya") or a digital bank
 * students mostly save in (MariBank, Tonik…). Only a suggestion: the student can switch it.
 */
export function suggestType(name: string): Wallet['type'] {
  return /savings|ipon|alkansya|time ?deposit/i.test(name) || findBrand(name)?.savings ? 'savings' : 'spending'
}

/** White or near-black, whichever reads better on `hex` (WCAG relative luminance). */
export function readableText(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
  // Contrast with white is 1.05/(lum+0.05); with #141414 (lum ≈ 0.007) it's (lum+0.05)/0.057.
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.057 ? '#ffffff' : '#141414'
}

/** How a wallet's card looks: the student's color if picked, else the brand's; a badge, or an icon for Cash and the default Savings. */
export function walletStyle(w: Pick<Wallet, 'id' | 'name' | 'type' | 'color'>): { badge: string | null; icon: 'wallet' | 'piggy' | null; color: string; text: string } {
  const brand = detectBrand(w.name)
  const icon = w.id === 'cash' ? 'wallet' : w.id === 'savings' && !brand ? 'piggy' : null
  const initials = words(w.name).slice(0, 2).map((p) => p[0].toUpperCase()).join('')
  const color = w.color ?? brand?.color ?? (w.id === 'cash' ? CASH_COLOR : w.type === 'savings' ? SAVINGS_COLOR : OTHER_COLOR)
  return { badge: icon ? null : brand?.badge ?? (initials || '?'), icon, color, text: readableText(color) }
}
