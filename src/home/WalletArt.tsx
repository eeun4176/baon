/*
 * WalletArt.tsx · Drawings for Home's wallet, all decorative:
 *   Bill        a paper bill (Cash)
 *   Pocket      the wallet's front, stitched, in the wallet's own look
 *   MiniWallet  the whole closed wallet in small (Customize)
 */
import type { ReactNode } from 'react'
import type { Paint } from '../ui/walletLook.ts'
import { backOf, SLIP_TILT } from './walletParts.ts'

/** A paper bill. */
export function Bill({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 230 100" aria-hidden="true" className={`block w-full ${className}`} fontWeight="900" textAnchor="middle">
      <rect width="230" height="100" rx="5" fill="#E3F3DF" />
      <rect x="5.5" y="5.5" width="219" height="89" rx="3" fill="#A5D6AC" stroke="#17613A" strokeWidth="1.8" />
      <ellipse cx="115" cy="50" rx="31" ry="35" fill="#E3F3DF" stroke="#17613A" strokeWidth="2.2" />
      <text x="115" y="65.8" fontSize="44" fill="#17613A">₱</text>
      {[21.7, 208.3].map((x) => [21.7, 78.3].map((y) => (
        <g key={`${x} ${y}`}>
          <circle cx={x} cy={y} r="12" fill="#E3F3DF" />
          <text x={x} y={y + 5.8} fontSize="16.2" fill="#17613A">₱</text>
        </g>
      )))}
      <path d="M43 42.5h20M47 57.5h12M167 42.5h20M171 57.5h12" stroke="#17613A" strokeOpacity="0.75" strokeWidth="5.6" strokeLinecap="round" />
    </svg>
  )
}

/** The wallet's front with its stitches. `className` sets the height. */
export function Pocket({ purse, className }: { purse: Paint; className: string }) {
  return (
    <span aria-hidden="true" className={`absolute inset-x-0 bottom-0 ${className}`}>
      <span className="pocket-shape absolute inset-0" style={{ background: purse.background }} />
      <svg viewBox="0 0 380 134" preserveAspectRatio="none" className="absolute inset-0 size-full" fill="none" stroke={purse.text} strokeOpacity="0.24" strokeWidth="1.5" strokeDasharray="6 6" strokeLinecap="round">
        <path vectorEffect="non-scaling-stroke" d="M10 36C10 20 19 12 34 12H127C145 12 150 32 190 32C230 32 235 12 253 12H346C361 12 370 20 370 36V96C370 114 358 124 340 124H40C22 124 10 114 10 96Z" />
      </svg>
    </span>
  )
}

/** The closed wallet in small. `cards`: front first. `children`: text on the pocket. */
export function MiniWallet({ purse, cards, children }: { purse: Paint; cards: Paint[]; children?: ReactNode }) {
  return (
    <span className="relative block aspect-[1.586] w-full">
      <span className="absolute inset-x-0 top-[24%] bottom-0 rounded-[13%/17%]" style={{ background: backOf(purse) }} />
      {/* back to front, so the first card ends up on top */}
      {cards.slice(0, SLIP_TILT.length).map((card, i) => (
        <span
          key={i}
          className="absolute inset-x-[6%] h-[60%] rounded-xl shadow-[0_-4px_10px_-6px_rgb(0_0_0/0.5)]"
          style={{ top: `${27 - i * 8}%`, transform: `rotate(${SLIP_TILT[i]}deg)`, background: card.background }}
        />
      )).reverse()}
      <Pocket purse={purse} className="aspect-[380/134]" />
      {children}
    </span>
  )
}
