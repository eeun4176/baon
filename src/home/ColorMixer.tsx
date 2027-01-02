/*
 * ColorMixer.tsx · "Custom" in Customize and Add wallet: three sliders to mix any color. Dragging shows the color live;
 * Customize saves it once, on letting go.
 */
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react'
import { hexToHsl, hslToHex, type Hsl } from '../ui/hsl.ts'
import { tr } from '../i18n/i18n.ts'

const HUES = `linear-gradient(to right, ${[0, 60, 120, 180, 240, 300, 360].map((h) => `hsl(${h} 85% 55%)`).join(', ')})`

/** The sliders. `color`: the one shown now; `onTry`: while dragging; `onPick`: on letting go. */
export function ColorMixer({ color, onTry, onPick }: { color: string; onTry: (hex: string) => void; onPick: (hex: string) => void }) {
  // The sliders' own numbers: a color can't tell its hue when it's gray, black or white.
  const [mix, setMix] = useState({ hex: '', hsl: { h: 0, s: 0, l: 0 } })
  const { h, s, l } = mix.hex === color ? mix.hsl : hexToHsl(color)
  const box = useRef<HTMLDivElement>(null)

  // React's onChange runs on every step of a drag; the browser's own "change" comes once, on letting go.
  const release = useEffectEvent(() => onPick(color))
  useEffect(() => {
    const el = box.current!
    const onChange = () => release()
    el.addEventListener('change', onChange)
    return () => el.removeEventListener('change', onChange)
  }, [])

  /** Shows a new mix. */
  function move(next: Partial<Hsl>) {
    const hsl = { h, s, l, ...next }
    if (next.h !== undefined) hsl.s = Math.max(s, 40) // on a gray, a new hue would change nothing
    const hex = hslToHex(hsl)
    setMix({ hex, hsl })
    onTry(hex)
  }

  const sliders = [
    { name: tr('Color'), key: 'h', value: h, min: 0, max: 360, track: HUES },
    { name: tr('Vividness'), key: 's', value: s, min: 0, max: 100, track: `linear-gradient(to right, hsl(${h} 0% ${l}%), hsl(${h} 100% ${l}%))` },
    { name: tr('Brightness'), key: 'l', value: l, min: 5, max: 95, track: `linear-gradient(to right, hsl(${h} ${s}% 5%), hsl(${h} ${s}% 50%), hsl(${h} ${s}% 95%))` },
  ] as const

  return (
    <div ref={box} role="group" aria-label={tr('Custom color')} className="grid animate-rise gap-x-6 gap-y-1 rounded-[1.25rem] bg-page px-4 pt-3.5 pb-2 sm:grid-cols-3">
      {sliders.map((x) => (
        <label key={x.key} className="flex min-w-0 flex-col text-xs font-extrabold text-muted">
          {x.name}
          <input type="range" min={x.min} max={x.max} value={x.value} onChange={(e) => move({ [x.key]: Number(e.target.value) })}
            className="color-slider" style={{ '--track': x.track, '--thumb': color } as CSSProperties} />
        </label>
      ))}
    </div>
  )
}
