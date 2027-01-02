/*
 * UtangScale.tsx · Plan's utang as a seesaw: what the student owes (ball and chain) against what's owed to them (money
 * bag). The heavier side goes down, and each object grows with its total. Tapping a side, or its total, prints that
 * side's receipt with every record: the name changes it, "Paid" logs a payment. Tapping again closes it. With no utang, both sides
 * are dashed outlines, and tapping one adds it there.
 */
import { useState, type ReactNode } from 'react'
import { formatPeso } from '../ledger/money.ts'
import { utangList, type Utang } from '../ledger/utang.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { SectionTitle } from './SectionTitle.tsx'
import { BagArt, BallArt, GhostBag, GhostBall } from './UtangArt.tsx'
import { tr } from '../i18n/i18n.ts'

type Side = 'owe' | 'owed'
const LABEL: Record<Side, string> = { owe: tr('You owe'), owed: tr('Owed to you') }

/** What's still left of these, in centavos. */
const sum = (list: Utang[]) => list.reduce((total, u) => total + u.left, 0)

/** What the beam rests on. */
const ScaleBase = () => <svg viewBox="0 0 58 46" aria-hidden="true" className="absolute bottom-0 left-1/2 w-[3.625rem] -translate-x-1/2 fill-bar"><path d="M26 3a3.5 3.5 0 0 1 6 0L56 41a3.5 3.5 0 0 1-3 5H5a3.5 3.5 0 0 1-3-5Z" /></svg>

/** The scale with nothing on it. Pointing at a side tips it that way; a tap adds an utang there. */
function EmptyScale({ onAdd }: { onAdd: (side: 'borrow' | 'lend') => void }) {
  const total = (side: 'borrow' | 'lend', s: Side) => (
    <button type="button" onClick={() => onAdd(side)} className={`flex shrink-0 flex-col gap-0.5 rounded-xl py-1 text-sm font-extrabold text-muted @min-[30rem]:mt-2 ${s === 'owed' ? 'text-right' : 'text-left'}`}>
      {LABEL[s]}<b className="text-3xl leading-[1.1] font-black tracking-tight text-ghost">{formatPeso(0)}</b>
    </button>
  )
  const spot = (side: 'borrow' | 'lend', label: string, art: ReactNode, look: string) => (
    <button type="button" data-side={side} onClick={() => onAdd(side)} aria-label={label} title={label} className={`absolute bottom-full rounded-2xl text-ghost transition-transform duration-200 hover:-translate-y-1 hover:text-blue ${look}`}>{art}</button>
  )
  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-x-2.5 gap-y-1 @min-[30rem]:min-h-46 @min-[30rem]:flex-nowrap @min-[30rem]:px-[1.875rem]">
        {total('borrow', 'owe')}
        <div className="group/saw relative order-3 h-43 min-w-0 basis-full @min-[30rem]:order-none @min-[30rem]:h-44 @min-[30rem]:shrink @min-[30rem]:basis-[21.25rem]">
          <ScaleBase />
          <div className="absolute inset-x-0 bottom-11 h-[0.6875rem] rounded-full bg-bar transition-transform duration-700 ease-[cubic-bezier(0.3,1.5,0.5,1)] group-has-[[data-side=borrow]:hover]/saw:-rotate-4 group-has-[[data-side=lend]:hover]/saw:rotate-4">
            {spot('borrow', tr('Add what you owe'), <GhostBall />, 'left-[6%] w-[6.625rem]')}
            {spot('lend', tr('Add what someone owes you'), <GhostBag />, 'right-[6%] w-[5.25rem]')}
          </div>
        </div>
        {total('lend', 'owed')}
      </div>
      <p className="flex min-h-10 items-center justify-center gap-2 text-sm font-extrabold text-muted"><span className="text-blue"><Icon name="pointer" className="size-[1.125rem]" /></span>{tr('No utang. Tap a side to add')}</p>
    </div>
  )
}

/** The section. */
export function UtangScale({ onAdd, onEdit, onPay }: { onAdd: (side?: 'borrow' | 'lend') => void; onEdit: (u: Utang) => void; onPay: (u: Utang) => void }) {
  const { transactions } = useSession()
  const [side, setSide] = useState<Side | null>(null)
  const open = utangList(transactions).filter((u) => u.left > 0)
  const lists: Record<Side, Utang[]> = {
    // You owe: in the order of "Coming up" (by due date, no date last)
    owe: open.filter((u) => u.owe).sort((a, b) => (a.tx.dueDate ?? '9').localeCompare(b.tx.dueDate ?? '9')),
    owed: open.filter((u) => !u.owe),
  }
  const totals = { owe: sum(lists.owe), owed: sum(lists.owed) }
  const diff = totals.owed - totals.owe
  const tilt = diff && Math.sign(diff) * (4 + (8 * Math.abs(diff)) / (totals.owed + totals.owe)) // 4 to 12 degrees
  const toggle = (s: Side) => ({ onClick: () => setSide(side === s ? null : s), 'aria-expanded': side === s })
  const dim = (s: Side) => (side && side !== s ? 'opacity-35' : '')

  /** One side's total. */
  const total = (s: Side) => (
    <button type="button" {...toggle(s)} className={`flex shrink-0 flex-col gap-0.5 rounded-xl py-1 text-sm font-extrabold text-muted @min-[30rem]:mt-2 ${s === 'owed' ? 'text-right' : 'text-left'} ${dim(s)}`}>
      {LABEL[s]}
      <b className={`leading-[1.1] font-black tracking-tight ${formatPeso(totals[s]).length > 9 ? 'text-xl' : 'text-3xl'} ${s === 'owed' ? 'text-blue' : 'text-ink'}`}>{formatPeso(totals[s])}</b>
    </button>
  )

  /** One side's object on the beam, left out at ₱0. The chain makes the ball's drawing wider. */
  const weight = (s: Side, art: ReactNode) => totals[s] > 0 && (
    <button type="button" {...toggle(s)} aria-label={tr('{0} {1}, show the records', LABEL[s], formatPeso(totals[s]))}
      style={{ width: `${((s === 'owe' ? 1.2 : 1) * (52 + 42 * Math.sqrt(totals[s] / Math.max(totals.owe, totals.owed)))) / 16}rem` }}
      className={`absolute bottom-full max-w-[44%] rounded-2xl transition-[opacity,translate,width] duration-300 hover:-translate-y-1 ${s === 'owe' ? 'left-[5%]' : 'right-[5%]'} ${dim(s)}`}>{art}</button>
  )

  return (
    <section aria-labelledby="utang-title" className="@container flex min-w-0 flex-[2_1_27rem] flex-col">
      <div className="@min-[30rem]:pr-[1.875rem]"><SectionTitle id="utang-title" title={tr('Utang')} add={tr('Add utang')} onAdd={() => onAdd()} /></div>
      {open.length ? (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-x-2.5 gap-y-1 @min-[30rem]:min-h-46 @min-[30rem]:flex-nowrap @min-[30rem]:px-[1.875rem]">
            {total('owe')}
            <div className="relative order-3 h-43 min-w-0 basis-full @min-[30rem]:order-none @min-[30rem]:h-44 @min-[30rem]:shrink @min-[30rem]:basis-[21.25rem]">
              <ScaleBase />
              <div style={{ transform: `rotate(${tilt.toFixed(1)}deg)` }} className="absolute inset-x-0 bottom-11 h-[0.6875rem] rounded-full bg-bar transition-transform duration-700 ease-[cubic-bezier(0.3,1.5,0.5,1)]">
                {weight('owe', <BallArt />)}
                {weight('owed', <BagArt />)}
              </div>
            </div>
            {total('owed')}
          </div>
          {side ? (
            // key: a new receipt prints when the side changes, not when a line does
            <div key={side} className="relative mx-auto mt-0.5 w-full max-w-[25rem] px-3">
              <div aria-hidden="true" className="absolute inset-x-0 top-0 z-1 h-2.5 rounded-full bg-bar" />
              <div className="plan-receipt mt-[0.3125rem]">
                <div className="flex flex-col bg-card px-5 pt-6 pb-[1.875rem]">
                  <h3 className="pb-3.5 text-center text-base font-black">{LABEL[side]}</h3>
                  <ul className="flex flex-col border-y-2 border-dashed border-bar py-1.5">
                    {lists[side].map((u) => (
                      <li key={u.tx.id} className="flex min-h-[2.875rem] items-center gap-2 text-[0.9375rem] font-extrabold">
                        <button type="button" title={tr('Edit')} onClick={() => onEdit(u)} className="min-h-8 min-w-0 truncate rounded-lg hover:text-blue">{u.tx.person}</button>
                        <span aria-hidden="true" className="mt-2 min-w-3.5 flex-1 border-b-2 border-dotted border-bar" />
                        <b className="font-black whitespace-nowrap">{formatPeso(u.left)}</b>
                        <button type="button" onClick={() => onPay(u)} aria-label={u.owe ? tr('You paid {0} back {1}', u.tx.person, formatPeso(u.left)) : tr('{0} paid you {1}', u.tx.person, formatPeso(u.left))}
                          className="relative ml-1 h-8 shrink-0 rounded-full px-3 text-[0.8125rem] font-black inset-ring-2 inset-ring-pebble-2 after:absolute after:-inset-x-1 after:-inset-y-1.5 hover:bg-pebble">{tr('Paid')}</button>
                      </li>
                    ))}
                    {!lists[side].length && <li className="flex min-h-[2.875rem] items-center justify-center text-sm font-bold text-muted">{side === 'owe' ? tr('All paid back') : tr('No one owes you')}</li>}
                  </ul>
                  <p className="flex justify-between gap-3 pt-3.5 text-lg font-black"><span>{tr('Total')}</span><span>{formatPeso(totals[side])}</span></p>
                </div>
              </div>
            </div>
          ) : (
            <p className="flex min-h-10 items-center justify-center gap-2 text-sm font-extrabold text-muted"><span className="text-blue"><Icon name="pointer" className="size-[1.125rem]" /></span>{tr('Tap a side to see the records')}</p>
          )}
        </div>
      ) : (
        <EmptyScale onAdd={onAdd} />
      )}
    </section>
  )
}
