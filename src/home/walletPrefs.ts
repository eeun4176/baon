/*
 * walletPrefs.ts · The student's choices for Home's wallet: the outer wallet's look, grid or list, which
 * balances are hidden and which groups are folded. One encrypted settings record, so they survive a
 * reload (also offline) and sync. A card's own color and design are on its wallet record instead.
 *
 * These are only looks, so damaged data never stops Home from opening: a bad field gets its default.
 */
import * as z from 'zod/mini'
import type { Look } from '../ui/walletLook.ts'
import type { Vault } from '../vault/vault.ts'

export interface WalletPrefs {
  look: Look // the outer wallet's
  view: 'grid' | 'list'
  hideAll: boolean // also hides wallets added later
  hidden: string[] // wallet ids, while hideAll is off
  folded: string[] // wallet groups
}

/** Plain, Auto, grid, nothing hidden or folded. */
export const DEFAULT_WALLET_PREFS: WalletPrefs = { look: {}, view: 'grid', hideAll: false, hidden: [], folded: [] }

/** Shown in place of a hidden amount. */
export const MASK = '₱ ••••'

const RECORD_ID = 'wallet-prefs'

const PrefsSchema = z.catch(
  z.object({
    look: z.catch(
      z.object({
        color: z.catch(z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/i))), undefined),
        design: z.catch(z.optional(z.string().check(z.maxLength(20))), undefined),
      }),
      DEFAULT_WALLET_PREFS.look,
    ),
    view: z.catch(z.enum(['grid', 'list']), DEFAULT_WALLET_PREFS.view),
    hideAll: z.catch(z.boolean(), DEFAULT_WALLET_PREFS.hideAll),
    hidden: z.catch(z.array(z.string()), DEFAULT_WALLET_PREFS.hidden),
    folded: z.catch(z.array(z.string()), DEFAULT_WALLET_PREFS.folded),
  }),
  DEFAULT_WALLET_PREFS,
)

/** Reads stored choices; never throws, anything damaged or missing gets its default. */
export function parseWalletPrefs(raw: unknown): WalletPrefs {
  return PrefsSchema.parse(raw)
}

let lastSave: Promise<unknown> = Promise.resolve() // never rejects

/** Saves the wallet choices, one save after another, so quick taps can't be stored out of order. */
export function saveWalletPrefs(vault: Vault, prefs: WalletPrefs): Promise<void> {
  const save = lastSave.then(() => vault.put('settings', RECORD_ID, parseWalletPrefs(prefs)))
  lastSave = save.catch(() => {})
  return save
}

/** Loads the wallet choices (the defaults if there are none or they can't be read). */
export async function loadWalletPrefs(vault: Vault): Promise<WalletPrefs> {
  let raw: unknown
  let seen: unknown
  do {
    await (seen = lastSave)
    raw = await vault.get(RECORD_ID).catch(() => undefined)
  } while (seen !== lastSave) // saved again while reading: read the newer one
  return parseWalletPrefs(raw)
}

/** Whether this wallet's balance is hidden. */
export function isHidden(prefs: WalletPrefs, id: string): boolean {
  return prefs.hideAll || prefs.hidden.includes(id)
}

/** Whether every balance is hidden (`ids` = every wallet in use): the total and the Today card are then hidden too. */
export function allHidden(prefs: WalletPrefs, ids: string[]): boolean {
  return prefs.hideAll || (ids.length > 0 && ids.every((id) => isHidden(prefs, id)))
}

/** Hides or shows one balance. `ids` = every wallet in use; hiding the last visible one becomes "hide all". */
export function toggleHidden(prefs: WalletPrefs, id: string, ids: string[]): WalletPrefs {
  const hidden = isHidden(prefs, id) ? (prefs.hideAll ? ids : prefs.hidden).filter((h) => h !== id) : [...prefs.hidden, id]
  const hideAll = ids.every((w) => hidden.includes(w))
  return { ...prefs, hideAll, hidden: hideAll ? [] : hidden }
}

/** Hides every balance, or shows them all again. */
export function toggleHideAll(prefs: WalletPrefs): WalletPrefs {
  return { ...prefs, hideAll: !prefs.hideAll, hidden: [] }
}
