/*
 * walletLook.test.ts · Wallet looks: the 8 designs and 8 colors, what Auto means, and that the small
 * text on a card stays readable (4.5:1 or more) on every color a card can get. Run: npm test
 */
import { describe, expect, it } from 'vitest'
import type { Wallet } from '../ledger/ledger.ts'
import { CARD_COLORS } from './brand.ts'
import { cardPaint, DESIGNS, LOOK_COLORS, pursePaint } from './walletLook.ts'

/** A wallet with this name (and anything else the test needs). */
const wallet = (name: string, extra: Partial<Wallet> = {}): Wallet => ({ id: 'w1', name, type: 'spending', openingCentavos: 0, archived: false, ...extra })

/** Every color in a CSS value as lowercase #rrggbb, in order. */
const hexes = (css: string) => (css.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi) ?? []).map((h) => (h.length === 4 ? h.replace(/[0-9a-f]/gi, '$&$&') : h).toLowerCase())

/** WCAG contrast ratio of two #rrggbb colors. */
function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Contrast of the card's text where the small text sits: the gradient's start. */
const startContrast = (p: { base: string; text: string }) => contrast(hexes(p.base)[0], hexes(p.text)[0])

// Color, the design's gradient start, and whether its text is dark.
const COLORS = [
  ['Blue', '#1E5EFF', '#1239ad', false],
  ['Green', '#1B7A3E', '#0f5329', false],
  ['Red', '#C8102E', '#8e0a20', false],
  ['Yellow', '#F5A524', '#ffc45c', true],
  ['Purple', '#6B2BD9', '#4a1a9e', false],
  ['Teal', '#01A3A4', '#005a5b', false],
  ['Pink', '#D6336C', '#a31f4c', false],
  ['Gray', '#30343B', '#1d2024', false],
] as const

describe('designs', () => {
  it('8 designs in the picker’s order', () => {
    expect(DESIGNS.map((d) => d.id)).toEqual(['plain', 'waves', 'bubbles', 'dots', 'stripes', 'checks', 'stars', 'coins'])
    expect(DESIGNS.map((d) => d.name)).toEqual(['Plain', 'Waves', 'Bubbles', 'Dots', 'Stripes', 'Checks', 'Stars', 'Coins'])
  })

  it('plain has no art: only the gradient', () => {
    const p = cardPaint(wallet('BPI'), { design: 'plain' })
    expect(p.background).toBe(p.base)
    expect(cardPaint(wallet('BPI'), {})).toEqual(p) // no design = plain
  })

  it('every other design draws its own art over the same gradient, as a data: picture', () => {
    const art = DESIGNS.filter((d) => d.id !== 'plain').map((d) => cardPaint(wallet('BPI'), { design: d.id }))
    const plain = cardPaint(wallet('BPI'), {})
    for (const p of art) {
      expect(p.background).toMatch(/url\(["']?data:image\/svg\+xml/)
      expect(p.background.endsWith(p.base)).toBe(true)
      expect([p.base, p.text]).toEqual([plain.base, plain.text])
    }
    expect(new Set(art.map((p) => p.background)).size).toBe(7)
  })

  it('a swatch (strong) shows the art stronger, on the same color', () => {
    const soft = cardPaint(wallet('BPI'), { design: 'waves' })
    const strong = cardPaint(wallet('BPI'), { design: 'waves' }, true)
    expect(strong.background).not.toBe(soft.background)
    expect(strong.base).toBe(soft.base)
  })

  it.each(['glitter', '', 'PLAIN ', 'constructor', '__proto__'])('a design this version doesn’t know (%j) looks plain and never throws', (design) => {
    expect(cardPaint(wallet('BPI'), { design })).toEqual(cardPaint(wallet('BPI'), {}))
    expect(cardPaint(wallet('BPI', { design }))).toEqual(cardPaint(wallet('BPI')))
    expect(pursePaint({ design })).toEqual(pursePaint({}))
  })
})

describe('colors', () => {
  it('the picker’s 8 colors are the wallet colors, with their names', () => {
    expect(LOOK_COLORS.map((c) => c.hex)).toEqual([...CARD_COLORS])
    expect(LOOK_COLORS.map((c) => c.name)).toEqual(COLORS.map(([name]) => name))
  })

  it.each(COLORS)('%s (%s): the design’s gradient, with readable text', (_, color, start, darkText) => {
    const p = cardPaint(wallet('BPI'), { color })
    expect(hexes(p.base)[0]).toBe(start)
    if (darkText) expect(contrast(hexes(p.text)[0], '#ffffff')).toBeGreaterThan(12)
    else expect(hexes(p.text)[0]).toBe('#ffffff')
    expect(startContrast(p)).toBeGreaterThanOrEqual(4.5)
    expect(cardPaint(wallet('BPI'), { color: color.toLowerCase() })).toEqual(p) // stored in small letters: the same color
    expect(pursePaint({ color })).toEqual(p) // and the same on the outer wallet
  })

  it.each(['#FFFFFF', '#000000', '#FFFF00', '#7F7F7F', '#12a594', '#0033A0'])('another color (%s) ends at that color and stays readable at the start', (color) => {
    const p = cardPaint(wallet('BPI'), { color })
    expect(hexes(p.base).at(-1)).toBe(color.toLowerCase())
    expect(startContrast(p)).toBeGreaterThanOrEqual(4.5)
  })

  it('any custom color stays readable, on a card and on the wallet', () => {
    const steps = ['00', '33', '66', '77', '88', '99', 'cc', 'ff']
    for (const r of steps) for (const g of steps) for (const b of steps) {
      const color = `#${r}${g}${b}`
      expect(startContrast(cardPaint(wallet('BPI'), { color })), color).toBeGreaterThanOrEqual(4.5)
      expect(startContrast(pursePaint({ color })), color).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe('Auto', () => {
  it.each(['GCash', 'GSave', 'Maya', 'GoTyme', 'MariBank', 'SeaBank', 'BPI', 'BDO', 'Metrobank', 'Landbank', 'PNB', 'UnionBank', 'Security Bank', 'RCBC', 'CIMB', 'Tonik', 'ShopeePay', 'Coins.ph', 'China Bank', 'EastWest', 'PSBank', 'Ate Liza fund'])(
    '%s stays readable', (name) => expect(startContrast(cardPaint(wallet(name)))).toBeGreaterThanOrEqual(4.5))

  it('Cash and savings stay readable', () => {
    expect(startContrast(cardPaint(wallet('Cash', { id: 'cash' })))).toBeGreaterThanOrEqual(4.5)
    expect(startContrast(cardPaint(wallet('Cash savings', { id: 'savings', type: 'savings' })))).toBeGreaterThanOrEqual(4.5)
  })

  it('follows the name: BPI and GCash differ', () => {
    expect(cardPaint(wallet('BPI')).base).not.toBe(cardPaint(wallet('GCash')).base)
  })

  it('on the outer wallet it is the dark hero color with white text', () => {
    const p = pursePaint({})
    expect(p.base).toContain('var(--color-hero)')
    expect(hexes(p.text)[0]).toBe('#ffffff')
    expect(p.background).toBe(p.base)
    expect(pursePaint({ design: 'coins' }).background).toContain('data:image/svg+xml')
  })
})

describe('a card’s own look', () => {
  const pink = wallet('BPI', { color: '#D6336C', design: 'stars' })
  it('the saved color and design are used', () => {
    expect(cardPaint(pink)).toEqual(cardPaint(wallet('BPI'), { color: '#D6336C', design: 'stars' }))
  })
  it('a look given on top (while customizing) replaces both, also with Auto and Plain', () => {
    expect(cardPaint(pink, {})).toEqual(cardPaint(wallet('BPI')))
    expect(cardPaint(pink, { color: '#1E5EFF' })).toEqual(cardPaint(wallet('BPI'), { color: '#1E5EFF' }))
  })
})
