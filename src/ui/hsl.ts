/* hsl.ts · Turns a color into hue, vividness and brightness for the custom color sliders, and back. */

/** Hue 0–360, saturation and lightness 0–100. */
export interface Hsl { h: number; s: number; l: number }

/** "#rrggbb" → whole-number sliders. */
export function hexToHsl(hex: string): Hsl {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b), l = max - d / 2
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: Math.round(h * 60), s: d ? Math.round((d / (1 - Math.abs(2 * l - 1))) * 100) : 0, l: Math.round(l * 100) }
}

/** Sliders → "#rrggbb". */
export function hslToHex({ h, s, l }: Hsl): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
  return '#' + [0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12
    return Math.round((l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255).toString(16).padStart(2, '0')
  }).join('')
}
