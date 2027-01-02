/*
 * BeforeNextBaon.tsx · The big card on Plan: how much must be paid before the next baon, how much of it is ready, and
 * one button that sets the rest aside (as far as the free money goes). "Short" = what's still missing after that.
 */
import { CalendarArt } from '../home/EmptyState.tsx'
import { formatPeso } from '../ledger/money.ts'
import { Icon, SplitBar } from '../ui/kit.tsx'
import type { planTotals } from './planMath.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const weekday = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short' })

/** The card. `nextBaon`: null while the baon is due; `showBudget`: false on a day with no class, when Home shows ₱0. */
export function BeforeNextBaon({ totals: t, nextBaon, showBudget, onSetAside, onAddBill }: {
  totals: ReturnType<typeof planTotals>
  nextBaon: string | null
  showBudget: boolean
  onSetAside: () => void
  onAddBill: () => void
}) {
  const empty = !t.before.length
  const amount = formatPeso(t.toPay).slice(1)
  const number = (
    <p className="flex flex-wrap items-baseline gap-x-2 font-black tracking-[-0.04em]">
      <span className="text-4xl text-muted/80">₱</span>
      {/* Very large amounts get smaller instead of leaving the card. */}
      <span key={amount} style={{ fontSize: `min(clamp(3.25rem, 17cqw, 5rem), ${150 / amount.length}cqw)` }} className={`animate-pop leading-[0.95] ${empty ? 'text-bar' : ''}`}>{amount}</span>
      <span className="text-xl tracking-tight whitespace-nowrap">{tr('to pay')}</span>
    </p>
  )
  const short = t.short > 0 && <span className="text-sm font-black text-trend-up">{tr('{0} short', formatPeso(t.short))}</span>

  return (
    <section aria-labelledby="before-title" className="@container flex min-w-0 flex-[2_1_27rem] flex-col gap-[1.125rem] rounded-[2rem] bg-card p-[1.625rem]">
      <div className="flex min-h-8 items-center justify-between gap-2.5">
        <h2 id="before-title" className="text-[1.0625rem] font-black">{tr('Before your next baon')}</h2>
        <span className="flex h-[1.875rem] shrink-0 items-center gap-1.5 rounded-full bg-page px-3 text-[0.8125rem] font-extrabold whitespace-nowrap">
          <Icon name="calendar" className="size-[0.9375rem]" />{nextBaon ? weekday.format(new Date(`${nextBaon}T00:00:00Z`)) : tr('Not in yet')}</span>
      </div>

      {empty ? (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="flex flex-col items-start gap-3">
            {number}
            {short}
            <button type="button" onClick={onAddBill} className="relative flex h-[2.375rem] items-center gap-1.5 rounded-full bg-blue-tint pr-[0.9375rem] pl-3 text-sm font-black text-blue after:absolute after:-inset-1">
              <Icon name="plus" className="size-4" />{tr('Add a bill')}</button>
          </div>
          <CalendarArt />
        </div>
      ) : (
        <>
          {number}
          <SplitBar className="h-3.5" label={tr('{0} ready, {1} not set aside', formatPeso(t.ready), formatPeso(t.gap))} parts={[{ amount: t.ready, color: 'bg-blue' }, { amount: t.gap, color: 'bg-gap' }]} />
          <div className="-mt-2 flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm font-extrabold text-muted">
            <span className="flex items-center gap-[0.4375rem]"><span className="size-2.5 rounded-[3px] bg-blue" />{tr('{0} ready', formatPeso(t.ready))}</span>
            {t.gap > 0 && <span className="flex items-center gap-[0.4375rem]"><span className="size-2.5 rounded-[3px] bg-gap" />{tr('{0} not set aside', formatPeso(t.gap))}</span>}
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-x-[1.125rem] gap-y-2.5 text-sm font-extrabold">
            {t.canSet > 0 && (
              <>
                <button type="button" onClick={onSetAside} className="min-h-11 rounded-full bg-blue px-5 text-[0.9375rem] font-black text-white">{tr('Set aside {0}', formatPeso(t.canSet))}</button>
                {showBudget && <span className="text-muted">{tr('Daily budget {0} → {1}', formatPeso(t.budgetNow), formatPeso(t.budgetAfter))}</span>}
              </>
            )}
            {short}
            {!t.gap && !t.short && (
              <span className="flex min-h-[3.125rem] items-center gap-2.5 text-base font-black">
                <span className="grid size-[1.875rem] place-items-center rounded-full bg-blue text-white"><Icon name="check" className="size-[1.125rem]" /></span>{tr('Everything is set aside')}</span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
