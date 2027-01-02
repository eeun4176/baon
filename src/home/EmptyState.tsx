/*
 * EmptyState.tsx · What a section of Home or Plan shows before it has any real data: a small drawing, one line
 * of what it's for, and the button that starts it. The drawings are decorative; their grays follow the theme.
 */
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Icon, type IconName } from '../ui/kit.tsx'

const BUTTON = 'mt-3.5 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-blue-tint px-[1.125rem] text-sm font-black text-blue hover:brightness-97'

/** Drawing, title, one sentence, and a button that goes to `action.to` or runs `action.onClick` (left out when there's nothing to start). `row` puts the text and button beside the drawing. */
export function EmptyState({ art, title, text, action, row = false, className = '' }: {
  art: ReactNode
  title: string
  text: string
  action?: { label: string; icon: IconName } & ({ to: string } | { onClick: () => void })
  row?: boolean
  className?: string
}) {
  return (
    <div className={`flex items-center ${row ? 'gap-5' : 'flex-col text-center'} ${className}`}>
      {art}
      <div className={row ? 'min-w-0 flex-[1_1_12.5rem]' : 'mt-2.5'}>
        <p className="font-black">{title}</p>
        <p className="mt-0.5 text-[0.8125rem] leading-snug font-bold text-muted">{text}</p>
        {action && ('to' in action ? (
          // state.modal: "?add=1" links open the Add window, and its close then goes back instead of leaving a step behind.
          <Link to={action.to} state={action.to.startsWith('?') ? { modal: true } : undefined} className={BUTTON}>
            <Icon name={action.icon} className="size-4" /> {action.label}</Link>
        ) : (
          <button type="button" onClick={action.onClick} className={BUTTON}><Icon name={action.icon} className="size-4" /> {action.label}</button>
        ))}
      </div>
    </div>
  )
}

/** Baon's sleepy smile. */
function Smile({ at, color = '#fff' }: { at: string; color?: string }) {
  return (
    <g transform={at} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round">
      <path d="M-15 0q5-6.5 10 0M5 0q5-6.5 10 0M-6 9q6 6.5 12 0" />
    </g>
  )
}

/** A four-point twinkle. */
const Twinkle = ({ at, color }: { at: string; color: string }) => <path transform={at} d="M0-6Q.8-.8 6 0Q.8.8 0 6Q-.8.8-6 0Q-.8-.8 0-6Z" fill={color} />

const ART = 'block max-w-full shrink-0'

/** A wallet with a bill floating out (Today, before any money). */
export function WalletArt() {
  return (
    <svg viewBox="0 0 96 84" aria-hidden="true" className={`${ART} w-24`}>
      <g className="art-float">
        <rect x="26" y="4" width="44" height="28" rx="6" fill="#A5D6AC" transform="rotate(-8 48 18)" />
        <circle cx="48" cy="17" r="7" fill="none" stroke="#17613A" strokeWidth="3" />
      </g>
      <rect x="8" y="26" width="72" height="50" rx="16" className="fill-blue" />
      <rect x="60" y="41" width="28" height="22" rx="9" fill="#6E98FF" />
      <circle cx="71" cy="52" r="4" fill="#fff" />
      <Smile at="translate(35 50) scale(0.9)" />
    </svg>
  )
}

/** A receipt over three blank rows (Today's entries). */
export function EntriesArt() {
  return (
    <svg viewBox="0 0 220 132" aria-hidden="true" className={`${ART} w-[13.75rem]`}>
      {[[20, 34, 1], [62, 34, 0.75], [104, 28, 0.35]].map(([y, height, opacity]) => (
        <g key={y} opacity={opacity} className="fill-pebble-2">
          <rect x="8" y={y} width="204" height={height} rx="13" className="fill-none stroke-bar" strokeWidth="2" strokeDasharray="5 6" />
          <rect x="17" y={y + 8} width="18" height="18" rx="6" />
          <rect x="44" y={y + 9} width="46" height="6" rx="3" />
          <rect x="44" y={y + 19} width="30" height="5" rx="2.5" />
          <rect x="176" y={y + 14} width="26" height="6" rx="3" />
        </g>
      ))}
      <g className="art-float">
        <path d="M78 16a10 10 0 0 1 10-10h44a10 10 0 0 1 10 10v88l-8-6-8 6-8-6-8 6-8-6-8 6-8-6-8 6Z" className="fill-blue" />
        <rect x="90" y="20" width="24" height="5" rx="2.5" fill="#fff" fillOpacity="0.55" />
        <rect x="90" y="30" width="40" height="5" rx="2.5" fill="#fff" fillOpacity="0.3" />
        <Smile at="translate(110 56) scale(1.05)" />
        <circle cx="142" cy="20" r="13" fill="#FFC94D" />
        <path d="M137.5 25V15h4.5a3.2 3.2 0 0 1 0 6.4h-4.5M134.5 17h12.5M134.5 19.6h12.5" fill="none" stroke="#8A5A00" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <Twinkle at="translate(56 14) scale(1.1)" color="#FFC94D" />
      <Twinkle at="translate(172 8) scale(0.7)" color="#86A8FF" />
    </svg>
  )
}

/** A sleeping bell (Heads up). */
export function BellArt() {
  return (
    <svg viewBox="0 0 120 92" aria-hidden="true" className={`${ART} w-30`}>
      <circle cx="60" cy="50" r="40" className="fill-blue-tint" />
      <g className="art-sway" style={{ transformOrigin: '60px 18px' }}>
        <circle cx="60" cy="19" r="5" fill="#E0A526" />
        <path d="M60 20c-15 0-23 11-23 25v13l-6 8a3 3 0 0 0 2.5 5h53a3 3 0 0 0 2.5-5l-6-8V45c0-14-8-25-23-25Z" fill="#FFC94D" />
        <path d="M52 74a8 8 0 0 0 16 0Z" fill="#E0A526" />
        <Smile at="translate(60 46) scale(0.85)" color="#1D1F1E" />
      </g>
      <path d="M92 26h9l-9 11h9M106 10h7l-7 9h7" fill="none" stroke="#86A8FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** A coin growing a sprout (Ipon cast). */
export function SproutArt() {
  return (
    <svg viewBox="0 0 120 96" aria-hidden="true" className={`${ART} w-30`}>
      <ellipse cx="60" cy="86" rx="46" ry="8" className="fill-pebble-2" />
      <g className="art-sway" style={{ transformOrigin: '60px 40px' }}>
        <path d="M60 42V22" fill="none" stroke="#1B7A3E" strokeWidth="4" strokeLinecap="round" />
        <path d="M60 28C60 16 51 10 38 10c0 12 9 18 22 18Z" fill="#34B96B" />
        <path d="M60 22C60 11 68 5 81 4c0 12-8 18-21 18Z" fill="#1F9D57" />
      </g>
      <path d="M24 86a36 36 0 0 1 72 0Z" fill="#E0A526" />
      <path d="M28 86a32 36 0 0 1 64 0Z" fill="#FFC94D" />
      <Smile at="translate(60 68) scale(0.9)" color="#1D1F1E" />
      <Twinkle at="translate(24 34) scale(0.9)" color="#FFC94D" />
      <Twinkle at="translate(98 30) scale(0.7)" color="#86A8FF" />
    </svg>
  )
}

/** An empty donut (Usual expenses, Plan: no limits). */
export function DonutArt() {
  return (
    <svg viewBox="0 0 124 124" aria-hidden="true" className={`${ART} w-[7.75rem]`}>
      <circle cx="62" cy="62" r="50" strokeWidth="20" className="fill-none stroke-pebble-2" />
      <Smile at="translate(62 60)" color="var(--color-bar)" />
    </svg>
  )
}

/** A smiling calendar (Plan: nothing to pay before the next baon). */
export function CalendarArt() {
  return (
    <svg viewBox="0 0 132 112" aria-hidden="true" className={`${ART} w-33`}>
      <ellipse cx="66" cy="102" rx="44" ry="7" className="fill-pebble-2" />
      <g className="art-float">
        <rect x="26" y="18" width="80" height="72" rx="18" className="fill-blue" />
        <path d="M34 42h64v30a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10Z" fill="#fff" />
        <path d="M46 12v14M86 12v14" strokeWidth="7" strokeLinecap="round" className="stroke-map-2" />
        <Smile at="translate(66 60) scale(0.8)" color="#1D1F1E" />
      </g>
      <Twinkle at="translate(18 26) scale(1.1)" color="#FFC94D" />
      <Twinkle at="translate(116 44) scale(0.8)" color="#FFC94D" />
    </svg>
  )
}
