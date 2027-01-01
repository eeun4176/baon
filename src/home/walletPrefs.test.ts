/*
 * walletPrefs.test.ts · Home's wallet choices: saved encrypted, never able to stop Home from opening,
 * and the rules for hiding one or all balances. Run: npm test
 */
import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createVault } from '../vault/vault.ts'
import { allHidden, DEFAULT_WALLET_PREFS, isHidden, loadWalletPrefs, parseWalletPrefs, saveWalletPrefs, toggleHidden, toggleHideAll, type WalletPrefs } from './walletPrefs.ts'

const mine: WalletPrefs = { look: { color: '#D6336C', design: 'waves' }, view: 'list', hideAll: false, hidden: ['bpi'], folded: ['banks'] }
const ids = ['cash', 'bpi', 'gcash']
/** Prefs with some fields changed from the defaults. */
const prefs = (changes: Partial<WalletPrefs>): WalletPrefs => ({ ...DEFAULT_WALLET_PREFS, ...changes })

describe('saving and loading', () => {
  it('starts with Plain, Auto, grid and nothing hidden, then keeps the student’s choices in one record', async () => {
    const vault = await createVault('prefs-user', 'Test')
    expect(DEFAULT_WALLET_PREFS).toEqual({ look: {}, view: 'grid', hideAll: false, hidden: [], folded: [] })
    expect(await loadWalletPrefs(vault)).toEqual(DEFAULT_WALLET_PREFS)
    await saveWalletPrefs(vault, mine)
    expect(await loadWalletPrefs(vault)).toEqual(mine)
    expect(await vault.get('wallet-prefs')).toEqual(mine)
    expect(await vault.list('settings')).toHaveLength(1)
  })

  it('a damaged or unreadable record gives the defaults, so Home still opens', async () => {
    const vault = await createVault('prefs-user-2', 'Test')
    await vault.put('settings', 'wallet-prefs', 'junk')
    expect(await loadWalletPrefs(vault)).toEqual(DEFAULT_WALLET_PREFS)
    const unreadable = { ...vault, get: () => Promise.reject(new Error('can’t decrypt')) }
    expect(await loadWalletPrefs(unreadable)).toEqual(DEFAULT_WALLET_PREFS)
  })
})

describe('parseWalletPrefs', () => {
  it.each([undefined, null, 'x', 42, true, [], {}, { look: null }])('%j → defaults', (raw) => {
    expect(parseWalletPrefs(raw)).toEqual(DEFAULT_WALLET_PREFS)
  })

  it.each([
    { view: 'cards' }, { hideAll: 'yes' }, { hidden: 'bpi' }, { hidden: [1, null] }, { folded: {} },
    { look: 'blue' }, { look: { color: 'url(https://x.test)' } }, { look: { color: 7, design: 7 } },
  ])('one wrong field %j → its default', (wrong) => {
    expect(parseWalletPrefs({ ...DEFAULT_WALLET_PREFS, ...wrong })).toEqual(DEFAULT_WALLET_PREFS)
  })

  it('good data comes back as it is; a field from a newer Baon is ignored', () => {
    expect(parseWalletPrefs(mine)).toEqual(mine)
    expect(parseWalletPrefs({ ...mine, somethingNew: 1 })).toEqual(mine)
  })
})

describe('hiding balances', () => {
  it('hide one, show it again; the rest of the choices stay, and the given prefs are not changed', () => {
    const before = structuredClone(mine)
    const both = toggleHidden(mine, 'cash', ids)
    expect(ids.map((id) => isHidden(both, id))).toEqual([true, true, false])
    expect(both).toMatchObject({ look: mine.look, view: 'list', folded: ['banks'], hideAll: false })
    expect(ids.map((id) => isHidden(toggleHidden(both, 'cash', ids), id))).toEqual([false, true, false])
    expect(mine).toEqual(before)
  })

  it('hide all covers every wallet, also one added later; showing all again shows every one', () => {
    const all = toggleHideAll(prefs({ hidden: ['bpi'] }))
    expect([...ids, 'added-later'].every((id) => isHidden(all, id))).toBe(true)
    const none = toggleHideAll(all)
    expect(none).toMatchObject({ hideAll: false, hidden: [] })
    expect(ids.some((id) => isHidden(none, id))).toBe(false)
  })

  it('all are hidden by "hide all", or when every wallet in use is hidden one by one', () => {
    expect(allHidden(prefs({ hideAll: true }), ids)).toBe(true)
    expect(allHidden(prefs({ hidden: ['cash', 'gcash'] }), ids)).toBe(false)
    expect(allHidden(prefs({ hidden: ['cash', 'gcash'] }), ['cash', 'gcash'])).toBe(true) // BPI was removed
    expect(allHidden(prefs({}), [])).toBe(false)
  })

  it('showing one while all are hidden keeps the others hidden', () => {
    const next = toggleHidden(prefs({ hideAll: true }), 'bpi', ids)
    expect(next.hideAll).toBe(false)
    expect([...next.hidden].sort()).toEqual(['cash', 'gcash'])
  })

  it('hiding the last visible one becomes hide all, so a wallet added later is hidden too', () => {
    const next = toggleHidden(prefs({ hidden: ['cash', 'gcash'] }), 'bpi', ids)
    expect(next).toMatchObject({ hideAll: true, hidden: [] })
    expect(isHidden(next, 'added-later')).toBe(true)
    expect(toggleHidden(prefs({}), 'cash', ['cash'])).toMatchObject({ hideAll: true, hidden: [] }) // the only wallet
  })

  it('a removed wallet still in the list doesn’t count as hidden', () => {
    const next = toggleHidden(prefs({ hidden: ['removed'] }), 'cash', ['cash', 'bpi'])
    expect(next.hideAll).toBe(false)
    expect(isHidden(next, 'bpi')).toBe(false)
    expect(toggleHidden(prefs({ hidden: ['removed', 'cash'] }), 'bpi', ['cash', 'bpi'])).toMatchObject({ hideAll: true, hidden: [] })
  })
})
