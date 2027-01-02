/*
 * walletLook.ts · How Home's wallet and its cards are painted: 8 designs (white SVG art) over a color.
 * No color = Auto: a card follows its bank or e-wallet (ui/brand.ts), the outer wallet the dark hero color.
 * Card colors are data, not theme tokens, so they're hex here. Small text sits at the gradient's start,
 * so that end is always the readable one.
 */
import type { Wallet } from '../ledger/ledger.ts'
import { tr } from '../i18n/i18n.ts'
import { CARD_COLORS, readableText, walletStyle } from './brand.ts'

/** What the student picked. No color = Auto (else hex); no design, or one this version doesn't know = plain. */
export interface Look {
  color?: string
  design?: string
}

/** Ready-made CSS: `background` = art over the gradient, `base` = the gradient only, `text` = the text color on it. */
export interface Paint {
  background: string
  base: string
  text: string
}

const WHITE = '#ffffff'
const INK = '#1D1F1E'

/** The colors to pick, with the names shown for them. */
export const LOOK_COLORS: readonly { hex: string; name: string }[] = [tr('Blue'), tr('Green'), tr('Red'), tr('Yellow'), tr('Purple'), tr('Teal'), tr('Pink'), tr('Gray')]
  .map((name, i) => ({ hex: CARD_COLORS[i], name }))

/** The ring of the "Custom" swatch: every hue. */
export const RAINBOW = 'conic-gradient(#ff4d4d, #ffb020, #ffe14d, #3ecf6b, #22b8cf, #4d7cff, #a855f7, #ff4da6, #ff4d4d)'

/** Each picker color's gradient and text, in CARD_COLORS order. */
const COLOR_PAINT: readonly [gradient: string, text: string][] = [
  ['linear-gradient(120deg, #1239AD, #1E5EFF 70%, #2F69FF)', WHITE],
  ['linear-gradient(120deg, #0F5329, #1B7A3E 60%, #1F8544)', WHITE],
  ['linear-gradient(120deg, #8E0A20, #C8102E 60%, #D42A45)', WHITE],
  ['linear-gradient(120deg, #FFC45C, #F5A524 60%, #EE9A12)', INK],
  ['linear-gradient(120deg, #4A1A9E, #6B2BD9 60%, #7B40E3)', WHITE],
  ['linear-gradient(120deg, #005A5B, #007F80 60%, #018A8B)', WHITE],
  ['linear-gradient(120deg, #A31F4C, #D6336C 60%, #DB4177)', WHITE],
  ['linear-gradient(120deg, #1D2024, #30343B 60%, #434852)', WHITE],
]

/** Joins f(0) … f(n − 1). */
const range = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('')

/** A rounded star, slightly turned so no two look the same. */
function star([x, y, r]: number[]): string {
  const points = range(10, (k) => {
    const a = ((-90 + 36 * k + ((x * 7 + y) % 30) - 15) * Math.PI) / 180
    const q = k % 2 ? r / 2 : r
    return `${k ? 'L' : ''}${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)} `
  })
  return `<path d="M${points}Z"/>`
}

/** A peso coin. */
const coin = ([x, y, r, turn]: number[]) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><circle r="${r}" stroke-width="${(r * 0.15).toFixed(1)}"/><path transform="scale(${(r * 0.082).toFixed(3)})" stroke-width="1.7" d="M-2.6 6V-6H.8A3.3 3.3 0 0 1 .8 .6H-2.6M-5.4 -3.9H5.2M-5.4 -1.5H5.2"/></g>`

// The art of each design, drawn on 206 × 130.
const ART: { id: string; name: string; draw?: () => string }[] = [
  { id: 'plain', name: tr('Plain') },
  { id: 'waves', name: tr('Waves'), draw: () => `<g fill="none" stroke="#fff" stroke-width="2.2">${range(12, (i) => { const y = -39 + i * 15; return `<path d="M-10 ${y + 34}C40 ${y - 18} 78 ${y + 58} 122 ${y + 12}S190 ${y - 26} 226 ${y + 20}"/>` })}</g>` },
  { id: 'bubbles', name: tr('Bubbles'), draw: () => [[182, 20, 30], [150, 62, 13], [196, 78, 16], [116, 14, 9], [168, 112, 22], [120, 100, 8], [92, 52, 6], [134, 38, 5], [24, 118, 18], [62, 96, 7], [56, 20, 11], [14, 52, 7], [96, 124, 5]].map(([x, y, r], i) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" fill-opacity="${i % 3 ? 0.95 : 0.65}"/>`).join('') },
  { id: 'dots', name: tr('Dots'), draw: () => `<g fill="#fff">${range(18, (i) => range(11, (j) => { const x = 4 + i * 12 + (j % 2 ? 6 : 0), y = 5 + j * 12; return `<circle cx="${x}" cy="${y}" r="${(0.7 + 4.2 * Math.max(0, (x / 206) * 0.62 + (1 - y / 130) * 0.38 - 0.12)).toFixed(1)}"/>` }))}</g>` },
  { id: 'stripes', name: tr('Stripes'), draw: () => `<g fill="#fff">${[[34, 14], [68, 5], [96, 22], [138, 5], [164, 14], [198, 5], [224, 22], [266, 5], [292, 14], [326, 5]].map(([x, w]) => `<path d="M${x} -2H${x + w}L${x + w - 134} 132H${x - 134}Z"/>`).join('')}</g>` },
  { id: 'checks', name: tr('Checks'), draw: () => `<g fill="#fff">${range(16, (i) => range(10, (j) => ((i + j) % 2 ? '' : `<path d="M${i * 13} ${j * 13}h13v13h-13Z"/>`)))}</g>` },
  { id: 'stars', name: tr('Stars'), draw: () => `<g fill="#fff" stroke="#fff" stroke-width="3" stroke-linejoin="round">${[[180, 26, 16], [138, 50, 8], [188, 82, 9], [152, 104, 14], [104, 20, 9], [108, 84, 6], [66, 46, 7], [22, 24, 8], [64, 112, 10], [22, 88, 6], [112, 122, 5]].map(star).join('')}</g>` },
  { id: 'coins', name: tr('Coins'), draw: () => `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${[[176, 28, 24, 14], [130, 58, 11, -12], [192, 92, 14, -10], [150, 114, 19, 12], [104, 16, 9, 10], [60, 44, 9, -14], [18, 20, 11, 12], [58, 108, 14, 10], [100, 104, 7, 0], [16, 78, 8, -8]].map(coin).join('')}</g>` },
]

/** The designs to pick, in the picker's order. */
export const DESIGNS: readonly { id: string; name: string }[] = ART

const layers = new Map<string, string>() // art already built, by design + opacity

/** The art as a CSS background layer ('' = plain), built once per design and opacity. */
function artLayer(design: string | undefined, opacity: number): string {
  const draw = ART.find((d) => d.id === design)?.draw
  if (!draw) return ''
  const key = `${design} ${opacity}`
  let layer = layers.get(key)
  if (!layer) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="206" height="130" viewBox="0 0 206 130" preserveAspectRatio="xMidYMid slice"><g opacity="${opacity}">${draw()}</g></svg>`
    layer = `url("data:image/svg+xml,${encodeURIComponent(svg)}") center / cover no-repeat, `
    layers.set(key, layer)
  }
  return layer
}

/** Gradient and text for any color: the design's own for the 8 picker colors, else derived from the color. */
function colorPaint(hex: string): readonly [gradient: string, text: string] {
  const known = CARD_COLORS.findIndex((c) => c.toLowerCase() === hex.toLowerCase())
  if (known >= 0) return COLOR_PAINT[known]
  const text = readableText(hex)
  // Start 30% closer to black under white text, or to white under dark text.
  const target = text === WHITE ? 0 : 255
  const start = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.7 + target * 0.3).toString(16).padStart(2, '0')).join('')
  return [`linear-gradient(120deg, #${start}, ${hex} 60%)`, text]
}

/** Puts a design's art over a gradient. */
function paint([base, text]: readonly [string, string], design: string | undefined, strong: boolean): Paint {
  const opacity = text === WHITE ? (strong ? 0.5 : 0.16) : strong ? 0.75 : 0.4
  return { background: artLayer(design, opacity) + base, base, text }
}

/** A wallet card's paint. `look` replaces the wallet's own color and design; `strong` = clearer art, for the design swatches. */
export function cardPaint(wallet: Pick<Wallet, 'id' | 'name' | 'type' | 'color' | 'design'>, look: Look = wallet, strong = false): Paint {
  return paint(colorPaint(walletStyle({ ...wallet, color: look.color }).color), look.design, strong)
}

/** The outer wallet's paint. */
export function pursePaint(look: Look, strong = false): Paint {
  return paint(look.color ? colorPaint(look.color) : ['linear-gradient(var(--color-hero), var(--color-hero))', WHITE], look.design, strong)
}
