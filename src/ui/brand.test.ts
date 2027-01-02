/* brand.test.ts · Wallet names map to the right bank/e-wallet card, short names don't false-match, card text stays readable. */
import { describe, expect, it } from 'vitest'
import { CARD_COLORS, detectBrand, readableText, sameBrand, sameName, walletGroup, walletStyle } from './brand.ts'

describe('detectBrand', () => {
  it.each([
    ['BPI Savings', 'BPI'],
    ['gcash', 'G'],
    ['GCash', 'G'],
    ['BDO Kabayan', 'BDO'],
    ['MariBank', 'Mari'],
    ['Maya Savings', 'M'],
    ['Security Bank', 'SB'],
    // Wallets students named before cards existed: any capitals, spaces or dashes.
    ['GcaSH', 'G'],
    ['GcasH', 'G'],
    ['gCASH', 'G'],
    ['GCASH', 'G'],
    ['Land Bank', 'LBP'],
    ['G Cash', 'G'],
    ['G-Cash', 'G'],
    ['my gcash', 'G'],
    ['bdo', 'BDO'],
    ['Sea Bank', 'Sea'],
  ])('%s → %s', (name, badge) => {
    expect(detectBrand(name)?.badge).toBe(badge)
  })

  it.each(['Club fund', 'Mom', 'Alkansya', 'Cash'])('%s is not a brand', (name) => {
    expect(detectBrand(name)).toBeNull()
  })
})

describe('sameName and sameBrand', () => {
  it('the same name written with other spaces, dashes or capitals is the same name', () => {
    expect(sameName('Mari Bank', 'MariBank')).toBe(true)
    expect(sameName('mari-bank', 'MARIBANK')).toBe(true)
    expect(sameName('MariBank Savings', 'MariBank')).toBe(false)
  })
  it('two names for one bank are the same brand; GCash and GSave are not', () => {
    expect(sameBrand('MariBank Savings', 'MariBank')).toBe(true)
    expect(sameBrand('BPI payroll', 'bpi')).toBe(true)
    expect(sameBrand('GSave', 'GCash')).toBe(false)
    expect(sameBrand('Ate fund', 'Ate fund')).toBe(false) // no brand detected: names decide
  })
})

describe('readableText', () => {
  it('dark text on white, white text on navy', () => {
    expect(readableText('#FFFFFF')).not.toBe('#ffffff')
    expect(readableText('#0033A0')).toBe('#ffffff')
  })
  it('every card color has readable text (contrast ≥ 4.5)', () => {
    for (const c of CARD_COLORS) expect(contrast(c, readableText(c))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('walletStyle', () => {
  const w = (id: string, name: string, type: 'spending' | 'savings' = 'spending', color?: string) => ({ id, name, type, color })
  it('a chosen color wins over the brand color', () => {
    expect(walletStyle(w('x', 'BPI', 'spending', '#12a594')).color).toBe('#12a594')
  })
  it('without a choice it follows the name, so renaming re-detects', () => {
    expect(walletStyle(w('x', 'BPI')).badge).toBe('BPI')
    expect(walletStyle(w('x', 'BDO')).badge).toBe('BDO')
  })
  it('Cash and the default Savings get icons', () => {
    expect(walletStyle(w('cash', 'Cash')).icon).toBe('wallet')
    expect(walletStyle(w('savings', 'Savings', 'savings')).icon).toBe('piggy')
  })
  it.each<[string, string, string, 'spending' | 'savings', string]>([
    // why, id, name, type, Auto color
    ['a known brand', 'x', 'BPI', 'spending', '#B11116'],
    ['a known brand in a savings wallet', 'x', 'MariBank', 'savings', '#EE6A24'],
    ['the first Savings named after a bank', 'savings', 'MariBank', 'savings', '#EE6A24'],
    ['Cash is green', 'cash', 'Pitaka ko', 'spending', '#1B7A3E'],
    ['the first Savings stays pink, whatever its name', 'savings', 'Ipon ko', 'savings', '#D6336C'],
    ['any other savings is charcoal', 'x', 'Alkansya', 'savings', '#30343B'],
    ['an unknown spending wallet is charcoal', 'x', 'Ate fund', 'spending', '#30343B'],
    ['no name yet', 'new', '', 'spending', '#30343B'],
  ])('Auto color: %s', (_, id, name, type, color) => {
    expect(walletStyle(w(id, name, type)).color).toBe(color)
  })
  it('an unknown name gets its initials', () => {
    expect(walletStyle(w('x', 'Ate Liza fund')).badge).toBe('AL')
    expect(walletStyle(w('x', 'piggy')).badge).toBe('P')
  })
})

describe('walletGroup', () => {
  it.each([
    ['GCash', 'ewallets'], ['my gcash', 'ewallets'], ['GSave', 'ewallets'], ['Maya', 'ewallets'], ['ShopeePay', 'ewallets'], ['Coins.ph', 'ewallets'],
    ['BPI', 'banks'], ['BPI Savings', 'banks'], ['MariBank', 'banks'], ['Sea Bank', 'banks'], ['GoTyme', 'banks'],
    ['Cash savings', 'other'], ['Alkansya', 'other'], ['Cash', 'other'], // only the real Cash wallet (its id) is cash
  ])('%s → %s', (name, group) => {
    expect(walletGroup({ id: 'w1', name })).toBe(group)
  })
  it('an unknown name goes where the student said; a known one decides for itself', () => {
    expect(walletGroup({ id: 'w1', name: 'Rural Bank ng Bayan', group: 'banks' })).toBe('banks')
    expect(walletGroup({ id: 'w1', name: 'Palawan', group: 'ewallets' })).toBe('ewallets')
    expect(walletGroup({ id: 'w1', name: 'Palawan', group: undefined })).toBe('other')
    expect(walletGroup({ id: 'w1', name: 'GCash', group: 'banks' })).toBe('ewallets')
    expect(walletGroup({ id: 'cash', name: 'Pitaka', group: 'banks' })).toBe('cash')
  })
  it('Cash is cash by its id, whatever the student names it', () => {
    for (const name of ['Cash', 'Pitaka ko', 'GCash']) expect(walletGroup({ id: 'cash', name })).toBe('cash')
  })
})

/** WCAG contrast ratio of two hex colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
