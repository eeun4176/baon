/*
 * StreakFlame.tsx · Home's streak: a drawn flame with the number of days on it, opening the Streak page.
 * It stands still; the flicker, glow and sparks play only on hover, focus or press, and nothing changes size.
 * Orange from 1 day, blue from 30, violet from 100 (number, glow and sparks follow), gray at 0.
 * Colors and effects are in index.css (.flame). Other screens use the pictures in flame.ts.
 */
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { tr } from '../i18n/i18n.ts'

// Each spark: where it starts (x, y), its size, how far it flies (dx, dy), its wait in ms, and which of the 4 spark colors.
const SPARKS = [[33, 13, 3, -6, -24, 0, 1], [17, 25, 2.4, -14, -22, 170, 2], [54, 25, 2.4, 13, -26, 90, 3], [42, 15, 2, 11, -32, 320, 4], [23, 16, 2, -6, -32, 430, 3], [56, 34, 2, 18, -18, 260, 2]]

/** The flame and its number. */
export function StreakFlame({ days }: { days: number }) {
  const tier = days >= 100 ? 'violet' : days >= 30 ? 'blue' : days >= 1 ? 'orange' : 'none'
  const label = days ? tr('{0}-day streak', days) : tr('No streak yet')
  return (
    <Link to="/streak" aria-label={label} title={label} data-tier={tier} className="flame relative flex h-12 shrink-0 items-center rounded-xl before:absolute before:-inset-x-1 before:inset-y-0">
      <svg viewBox="0 0 64 64" aria-hidden="true" className="-mt-1 -ml-1 block size-10 overflow-visible">
        <defs>
          <radialGradient id="flame-glow"><stop stopColor="var(--flame-2)" stopOpacity="0.38" /><stop offset="0.6" stopColor="var(--flame-2)" stopOpacity="0.14" /><stop offset="1" stopColor="var(--flame-2)" stopOpacity="0" /></radialGradient>
          <linearGradient id="flame-a" x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--flame-2)" /><stop offset="1" stopColor="var(--flame-4)" /></linearGradient>
          <linearGradient id="flame-b" x1="0" y1="0" x2="0" y2="1"><stop stopColor="var(--flame-1)" /><stop offset="1" stopColor="var(--flame-3)" /></linearGradient>
        </defs>
        <circle className="flame-glow" cx="32" cy="35" r="44" fill="url(#flame-glow)" />
        <path d="M34 4C36 14 48 19 52 31C53.5 28 53.5 25 52.5 21.5C58 27 60 34 60 40C60 53 47.5 61 32 61S4 53 4 40C4 30 10 24 16 18C16.3 22.5 17.7 25.5 20.5 27.5C21 18 28 12 34 4Z" fill="url(#flame-a)" />
        <path d="M32 22C36 30 49 33 49 44C49 53 41.5 58 32 58S15 53 15 44C15 33 28 30 32 22Z" fill="url(#flame-b)" />
        <path d="M32 37C34 42.5 41.5 45 41.5 50.5C41.5 55.5 37 58 32 58S22.5 55.5 22.5 50.5C22.5 45 30 42.5 32 37Z" fill="var(--flame-core)" />
        {SPARKS.map(([x, y, r, dx, dy, wait, color]) => (
          <circle key={wait} className="flame-spark" cx={x} cy={y} r={r} fill={`var(--flame-${color})`} style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--t': `${wait}ms` } as CSSProperties} />
        ))}
      </svg>
      <span aria-hidden="true" className="flame-days relative mt-[1.0625rem] -ml-[0.5625rem] text-[1.3125rem] leading-none font-black tracking-[-0.045em]">{days}</span>
    </Link>
  )
}
