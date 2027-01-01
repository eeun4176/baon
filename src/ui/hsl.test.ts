/* hsl.test.ts · The custom color sliders: known colors, and no drift there and back. */
import { describe, expect, it } from 'vitest'
import { hexToHsl, hslToHex } from './hsl.ts'

describe('hsl', () => {
  it.each([
    ['#ff0000', { h: 0, s: 100, l: 50 }],
    ['#00ff00', { h: 120, s: 100, l: 50 }],
    ['#0000ff', { h: 240, s: 100, l: 50 }],
    ['#ffffff', { h: 0, s: 0, l: 100 }],
    ['#000000', { h: 0, s: 0, l: 0 }],
    ['#bf4080', { h: 330, s: 50, l: 50 }],
  ])('%s both ways', (hex, hsl) => {
    expect(hexToHsl(hex)).toEqual(hsl)
    expect(hslToHex(hsl)).toBe(hex)
  })

  it('every slider position makes a real color', () => {
    for (let h = 0; h <= 360; h += 15) for (let s = 0; s <= 100; s += 20) for (let l = 0; l <= 100; l += 10) {
      expect(hslToHex({ h, s, l })).toMatch(/^#[0-9a-f]{6}$/)
    }
  })
})
