/*
 * ComingUp.tsx · Everything still to pay on Plan, in one list by due date: bills, school expenses and utang the
 * student owes, with a "Next baon" line between what's due before and after it (no due date: last).
 *   Not set aside yet → "Set aside"; ready → "Paid", which opens the pay pop-up. Utang is always ready: it's held back.
 * "Paid · 3" switches to what was paid, where Undo moves one back. The row's shape is in index.css (.plan-row).
 */
import { manilaDate } from '../budget/days.ts'
import { CategoryTile } from '../home/CategoryTile.tsx'
import { BellArt, EmptyState } from '../home/EmptyState.tsx'
import { formatPeso } from '../ledger/money.ts'
import { dueStatus } from '../ledger/utang.ts'
import { Icon } from '../ui/kit.tsx'
import type { AddTarget } from './AddToPlan.tsx'
import type { PaidItem, PlanItem } from './planMath.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const weekday = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' })
const month = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short' })

const QUICK = [[tr('Load promo'), 'bill'], [tr('Project'), 'school'], [tr('Org fee'), 'school'], [tr('Uniform / PE'), 'school'], [tr('Field trip'), 'school']] as const

/** How a record is called in the list: an utang is "Pay back Mia". */
const nameOf = (x: PlanItem | PaidItem) => (x.kind === 'utang' ? tr('Pay back {0}', x.title) : x.title)

/** "In 3 days", "Tomorrow", "Today", "2 days late" or "Anytime". */
function awayText(date: string | undefined): string {
  const { kind, days } = dueStatus(date, manilaDate())
  if (kind === 'none') return tr('Anytime')
  if (kind === 'today') return tr('Today')
  if (kind === 'late') return days === -1 ? tr('1 day late') : tr('{0} days late', -days)
  return days === 1 ? tr('Tomorrow') : tr('In {0} days', days)
}

/** A day as a small word over its number: "Tue 5", or "Jan 20" when it's further away. Empty without a day. */
function DateCell({ day, style = weekday, blue = false }: { day?: string | null; style?: Intl.DateTimeFormat; blue?: boolean }) {
  return (
    <span className={`flex flex-col items-center gap-0.5 text-xs leading-none font-extrabold [grid-area:date] ${blue ? 'text-blue' : 'text-muted'}`}>
      {day && <><span>{style.format(new Date(`${day}T00:00:00Z`))}</span> <b className={`text-[1.3125rem] leading-none font-black tracking-tight @min-[38.75rem]:text-2xl ${blue ? '' : 'text-ink'}`}>{Number(day.slice(8))}</b></>}
    </span>
  )
}

/** One line of the list, for something still to pay or already paid. */
function Row({ x, day, far, first, last, later, ready, soon, note, onEdit, button, say, onButton }: {
  x: PlanItem | PaidItem
  day?: string // left out when the row above has the same one
  far: boolean // show the month, not the weekday
  first: boolean // the rail starts here
  last: boolean // the rail ends here
  later?: boolean // after the next baon: the rail is dashed
  ready: boolean // set aside or paid: a blue check
  soon?: boolean // due tomorrow or sooner, and not ready
  note: string
  onEdit?: () => void
  button: string
  say: string // the button for screen readers, with the name
  onButton: () => void
}) {
  const nameStyle = 'line-clamp-2 max-w-full min-h-6 rounded-lg text-left text-base leading-tight wrap-anywhere font-extrabold text-ink @min-[38.75rem]:text-[1.0625rem]'
  return (
    <li className="plan-row group" data-first={first || undefined} data-last={last || undefined} data-later={later || undefined}>
      <DateCell day={day} style={far ? month : weekday} />
      <span aria-hidden="true" className="plan-rail">
        <span className={`relative grid size-6 place-items-center rounded-full border-[2.5px] transition-colors ${ready ? 'border-blue bg-blue text-white' : `bg-page @min-[38.75rem]:group-hover:bg-card ${soon ? 'border-trend-up' : 'border-bar'}`}`}>
          {ready && <Icon name="check" className="size-[0.8125rem] stroke-4" />}</span>
      </span>
      <span aria-hidden="true" className="size-10 [grid-area:face] @min-[38.75rem]:size-[2.875rem] [&>*]:size-full">
        {x.kind === 'utang'
          ? <span className="grid place-items-center rounded-full bg-blue-tint text-[1.0625rem] font-black text-blue">{x.title.charAt(0).toUpperCase()}</span>
          : <span className="grid rounded-[29%] bg-card [&>*]:size-full"><CategoryTile categoryId={x.categoryId} /></span>}
      </span>
      <span className="flex min-w-0 flex-col items-start gap-px [grid-area:what]">
        {onEdit ? <button type="button" title={tr('Edit')} onClick={onEdit} className={`${nameStyle} hover:text-blue`}>{nameOf(x)}</button> : <span className={nameStyle}>{nameOf(x)}</span>}
        <span className={`max-w-full text-[0.8125rem] ${soon ? 'font-extrabold text-trend-up' : 'font-bold text-muted'}`}>{note}</span>
      </span>
      <span className="self-end text-right text-[1.0625rem] font-black tracking-tight whitespace-nowrap [grid-area:amount] @min-[38.75rem]:self-auto @min-[38.75rem]:text-[1.1875rem]">{formatPeso(x.amount)}</span>
      <button type="button" aria-label={say} onClick={onButton}
        className={`relative h-8 self-start justify-self-end rounded-full px-3 text-[0.8125rem] font-black whitespace-nowrap [grid-area:button] after:absolute after:-inset-x-1 after:-inset-y-1.5 @min-[38.75rem]:h-[2.125rem] @min-[38.75rem]:self-auto @min-[38.75rem]:px-[0.8125rem] ${ready ? 'inset-ring-2 inset-ring-pebble-2 hover:bg-pebble' : 'bg-blue-tint text-blue'}`}>
        {button}</button>
    </li>
  )
}

/** The section. `nextBaon`: null while the baon is due, when its day isn't known; `view`: what's still to pay, or what was paid. */
export function ComingUp({ before, after, paid, nextBaon, view, onView, onAdd, onEdit, onSetAside, onPay, onUndoPaid }: {
  before: PlanItem[]
  after: PlanItem[]
  paid: PaidItem[]
  nextBaon: string | null
  view: 'up' | 'paid'
  onView: (view: 'up' | 'paid') => void
  onAdd: (target: AddTarget) => void
  onEdit: (item: PlanItem) => void
  onSetAside: (item: PlanItem) => void
  onPay: (item: PlanItem) => void
  onUndoPaid: (item: PaidItem) => void
}) {
  const showPaid = view === 'paid' && paid.length > 0

  /** The rows on one side of the "Next baon" line. */
  const rows = (list: PlanItem[], later: boolean) => list.map((x, i) => {
    const ready = x.saved >= x.amount
    return (
      <Row key={x.id} x={x} day={x.date === list[i - 1]?.date ? undefined : x.date} far={later} first={!later && i === 0} last={later && i === list.length - 1} later={later}
        ready={ready} soon={!ready && !!x.date && dueStatus(x.date, manilaDate()).days <= 1}
        note={x.saved > 0 && !ready ? tr('{0} of it is ready', formatPeso(x.saved)) : awayText(x.date)} onEdit={() => onEdit(x)}
        button={ready ? tr('Paid') : tr('Set aside')} say={ready ? tr('Mark paid: {0}', nameOf(x)) : tr('Set aside {0} for {1}', formatPeso(x.amount - x.saved), nameOf(x))}
        onButton={() => (ready ? onPay(x) : onSetAside(x))} />
    )
  })

  return (
    <section aria-labelledby="coming-title" className="mt-4 flex min-w-0 flex-col">
      <div className="flex min-h-8 items-center justify-between gap-2.5">
        <h2 id="coming-title" className="text-[1.375rem] font-black tracking-tight">{showPaid ? tr('Paid') : tr('Coming up')}</h2>
        {paid.length > 0 && (
          <button type="button" onClick={() => onView(showPaid ? 'up' : 'paid')} className="relative -mr-2.5 h-8 rounded-full px-2.5 text-sm font-black whitespace-nowrap text-blue after:absolute after:-inset-1.5 hover:underline">
            {showPaid ? tr('Coming up') : tr('Paid · {0}', paid.length)}</button>
        )}
      </div>
      {showPaid ? (
        <ul className="@container mt-2.5 flex flex-col">
          {paid.map((x, i) => (
            <Row key={x.id} x={x} day={x.paidOn === paid[i - 1]?.paidOn ? undefined : x.paidOn} far first={i === 0} last={i === paid.length - 1} ready
              note={x.kind === 'utang' ? tr('Paid back') : tr('Paid')} button={tr('Undo')} say={tr('Move {0} back to Coming up', nameOf(x))} onButton={() => onUndoPaid(x)} />
          ))}
        </ul>
      ) : before.length || after.length ? (
        <ul className="@container mt-2.5 flex flex-col">
          {rows(before, false)}
          <li className="plan-row" data-baon data-first={!before.length || undefined} data-last={!after.length || undefined}>
            <DateCell day={nextBaon} blue />
            <span aria-hidden="true" className="plan-rail">
              <span className="relative -mx-1 grid size-[2.125rem] place-items-center rounded-full bg-blue text-white ring-[0.375rem] ring-page"><Icon name="banknote" className="size-[1.125rem]" /></span>
            </span>
            <span className="relative text-[1.0625rem] font-black text-blue [grid-column:3/-1] [grid-row:1/-1]">{tr('Next baon')}</span>
          </li>
          {rows(after, true)}
        </ul>
      ) : (
        <>
          <EmptyState art={<BellArt />} title={tr('Nothing coming up')} text={tr('Start with one of these.')} className="pt-[1.125rem]" />
          <div className="mt-3.5 mb-2.5 flex flex-wrap justify-center gap-2">
            {QUICK.map(([name, kind]) => <button key={name} type="button" onClick={() => onAdd({ kind, name })} className="h-[2.375rem] rounded-full bg-card px-3.5 text-sm font-extrabold whitespace-nowrap hover:bg-pebble">{name}</button>)}
          </div>
        </>
      )}
    </section>
  )
}
