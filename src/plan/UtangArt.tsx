/*
 * UtangArt.tsx · Plan's two utang drawings: a ball and chain (what the student owes) and a money bag (what's owed to them),
 * each also as a dashed outline for the empty scale. Decorative.
 */

/** The ₱ on both objects. */
const Peso = ({ x, y, className }: { x: number; y: number; className: string }) => <text x={x} y={y} fontSize="31" textAnchor="middle" fontWeight="900" className={className}>₱</text>

/** A ball and chain: what the student owes. */
export function BallArt() {
  return (
    <svg viewBox="0 0 86 78" aria-hidden="true" className="block w-full overflow-visible">
      <g strokeWidth="4" className="fill-none stroke-muted">
        {[[51, 16, -8], [40, 15.5, 4], [29, 19, -34], [21, 28, -62], [17, 39, -82]].map(([x, y, turn]) => <ellipse key={x} cx={x} cy={y} rx="7" ry="5" transform={`rotate(${turn} ${x} ${y})`} />)}
      </g>
      <circle cx="16" cy="61" r="12.5" strokeWidth="7" className="fill-none stroke-ink" />
      <rect x="10" y="42" width="12" height="9" rx="3" className="fill-ink" />
      <rect x="51" y="14" width="14" height="14" rx="4" className="fill-ink" />
      <circle cx="58" cy="50" r="27" className="fill-ink" />
      <path d="M39 47a19.5 19.5 0 0 1 9-14" strokeWidth="4" strokeLinecap="round" className="fill-none stroke-muted" />
      <Peso x={59} y={61.5} className="fill-card" />
    </svg>
  )
}

/** A money bag: what's owed to the student. */
export function BagArt() {
  return (
    <svg viewBox="0 0 72 78" aria-hidden="true" className="block w-full overflow-visible">
      <path d="M25 19 17 6C21 1 26 6 30.5 3.5 34 1.5 38 1.5 41.5 3.5 46 6 51 1 55 6L47 19Z" className="fill-map-2" />
      <path d="M25 22C13 32 4 46 4 58 4 71 13 78 26 78H46C59 78 68 71 68 58 68 46 59 32 47 22Z" className="fill-blue" />
      <rect x="21" y="16" width="30" height="9" rx="4.5" className="fill-coin" />
      <Peso x={36} y={62} className="fill-white" />
    </svg>
  )
}

/** An empty spot for what the student owes: the ball and chain, only dashed. */
export function GhostBall() {
  return (
    <svg viewBox="0 0 86 78" aria-hidden="true" className="block w-full overflow-visible">
      <g strokeWidth="2.6" strokeLinecap="round" strokeDasharray="5 6.5" className="fill-none stroke-current">
        <path d="M52 15C40 8 24 16 18 41" /><circle cx="16" cy="61" r="14" /><circle cx="58" cy="50" r="26" />
      </g>
      <Peso x={58} y={61} className="fill-current" />
    </svg>
  )
}

/** An empty spot for what's owed to the student: the money bag, only dashed. */
export function GhostBag() {
  return (
    <svg viewBox="0 0 72 78" aria-hidden="true" className="block w-full overflow-visible">
      <g strokeWidth="2.6" strokeLinecap="round" strokeDasharray="5 6.5" className="fill-none stroke-current">
        <path d="M25 19 17 6C21 1 26 6 30.5 3.5 34 1.5 38 1.5 41.5 3.5 46 6 51 1 55 6L47 19Z" />
        <path d="M25 22C13 32 5 46 5 57 5 70 13 76.5 26 76.5H46C59 76.5 67 70 67 57 67 46 59 32 47 22Z" />
      </g>
      <Peso x={36} y={62} className="fill-current" />
    </svg>
  )
}
