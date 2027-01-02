/*
 * Plan.tsx · The Plan page. It answers one question: what do I need to pay before my next baon, and is that money ready?
 *   Class days button (ClassDays.tsx) and "Add" (AddToPlan.tsx: bill, school, utang, goal or limit)
 *   Before your next baon (BeforeNextBaon.tsx) beside Savings goals (SavingsGoals.tsx)
 *   Coming up (ComingUp.tsx): everything to pay, by due date; what was paid is behind "Paid · 3"
 *   Utang (UtangScale.tsx) beside Category limits (CategoryLimits.tsx)
 * Pairs stack by themselves when they don't fit side by side. The sums are in planMath.ts, and the daily budget is
 * Home's own (useToday), so both pages always agree. Every change saves through the session, with Undo.
 */
import { useRef, useState } from 'react'
import { nextBaonDay, planDaysText } from '../budget/allowance.ts'
import { useToday } from '../home/useToday.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon, Page } from '../ui/kit.tsx'
import { AddToPlan, type AddTarget } from './AddToPlan.tsx'
import { BeforeNextBaon } from './BeforeNextBaon.tsx'
import { CategoryLimits } from './CategoryLimits.tsx'
import { ClassDays } from './ClassDays.tsx'
import { ComingUp } from './ComingUp.tsx'
import { PayDialog, type Payable } from './PayDialog.tsx'
import { paidItems, planItems, planTotals, setAsideParts, type PaidItem, type PlanItem } from './planMath.ts'
import { SavingsGoals } from './SavingsGoals.tsx'
import { repeatCopy, withSaved, type SchoolExpense } from './school.ts'
import { useUndoToast } from './useSave.ts'
import { UtangScale } from './UtangScale.tsx'
import { tr } from '../i18n/i18n.ts'

type Open = { add: AddTarget } | { pay: Payable } | 'days' | null

/** Plan screen. */
export function Plan() {
  const { schoolExpenses, transactions, saveSchoolExpense, removeSchoolExpense, addTransaction, removeTransaction } = useSession()
  const { result: today, allowance } = useToday()
  const toast = useUndoToast()
  const [open, setOpen] = useState<Open>(null)
  const [view, setView] = useState<'up' | 'paid'>('up')
  const busy = useRef(false) // a second tap waits until the first one is saved

  const items = planItems(schoolExpenses, transactions)
  const paid = paidItems(schoolExpenses, transactions)
  const totals = planTotals({ items, today, nextBaon: nextBaonDay(allowance, today.today) })
  const nextBaon = today.allowanceDue ? null : allowance.nextDate
  const daysText = planDaysText(allowance, today.today)
  const close = () => setOpen(null)

  /** Opens the Add window on a tab, or on a record to change. A new bill shows up in "Coming up", so that list comes back. */
  function add(target: AddTarget) {
    setView('up')
    setOpen({ add: target })
  }

  /** Runs one save at a time. */
  async function once(run: () => Promise<void>) {
    if (busy.current) return
    busy.current = true
    await run()
    busy.current = false
  }

  /** Sets free money aside for these, soonest due first; it can stop halfway when the money runs out. */
  const setAside = (ids: string[]) => once(async () => {
    const parts = setAsideParts(items, ids, today.readyToSpend)
    if (!parts.size) return toast(tr('No free money left to set aside'), undefined, true)
    const before: SchoolExpense[] = []
    let put = 0, failed = false
    try {
      for (const { id, school, saved } of items) {
        const part = parts.get(id)
        if (!school || !part) continue
        await saveSchoolExpense(withSaved(school, saved + part))
        before.push(school)
        put += part
      }
    } catch {
      failed = true // what was saved stays, and Undo still takes it back
    }
    toast(failed ? tr('Couldn’t save. Try again.') : tr('{0} set aside', formatPeso(put)), before.length ? async () => { for (const item of before) await saveSchoolExpense(item) } : undefined, failed)
  })

  /** Takes back a payment from the Paid list, with the next copy it made. */
  const undoPaid = ({ payment, school, title, kind }: PaidItem) => once(async () => {
    const copy = school && repeatCopy(school, schoolExpenses, transactions)
    // Both come back or neither: a payment without its next copy would quietly stop a repeating bill.
    const restore = async () => {
      if (copy) await saveSchoolExpense(copy)
      try {
        await addTransaction(payment)
      } catch (failed) {
        if (copy) await removeSchoolExpense(copy.id)
        throw failed
      }
    }
    try {
      await removeTransaction(payment.id)
      if (copy) await removeSchoolExpense(copy.id)
    } catch {
      await restore().catch(() => {})
      return toast(tr('Couldn’t save. Try again.'), undefined, true)
    }
    toast(tr('{0} is back in Coming up', kind === 'utang' ? tr('Pay back {0}', title) : title), restore)
  })

  /** Opens the pay pop-up for a row. */
  const pay = ({ school, utang }: PlanItem) => setOpen(school ? { pay: { item: school } } : utang ? { pay: { utang } } : null)

  return (
    <Page>
      <div className="@container/plan flex flex-col gap-5">
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-2 max-[22.5rem]:gap-x-2">
          <h1 className="text-[2.125rem] leading-[1.15] font-black tracking-[-0.03em]">{tr('Plan')}</h1>
          <div className="flex min-w-0 items-center gap-1.5">
            <button type="button" title={tr('Class days')} aria-label={tr('Class days: {0}. Edit', daysText)} onClick={() => setOpen('days')} className="flex h-12 min-w-0 items-center gap-2 rounded-full pr-[1.125rem] pl-4 text-[0.9375rem] font-extrabold text-muted max-[22.5rem]:px-2.5 hover:bg-pebble-2 hover:text-ink">
              <Icon name="graduation-cap" className="size-5 shrink-0" /><span className="truncate">{daysText}</span></button>
            <button type="button" aria-label={tr('Add to Plan')} onClick={() => add({ kind: 'bill' })} className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-ink pr-[1.375rem] pl-[1.125rem] text-base font-black text-card">
              <Icon name="plus" className="size-5" />{tr('Add')}</button>
          </div>
        </header>

        <div className="flex flex-wrap items-stretch gap-[1.125rem]">
          <BeforeNextBaon totals={totals} nextBaon={nextBaon} showBudget={today.isClassDay} onSetAside={() => setAside(totals.before.map((x) => x.id))} onAddBill={() => add({ kind: 'bill' })} />
          <SavingsGoals onAdd={() => add({ kind: 'goal' })} onEdit={(wallet) => add({ kind: 'goal', wallet })} />
        </div>

        <ComingUp before={totals.before} after={totals.after} paid={paid} nextBaon={nextBaon} view={view} onView={setView} onAdd={add}
          onEdit={({ kind, school, utang }) => add({ kind, school, utang })} onSetAside={(x) => setAside([x.id])} onPay={pay} onUndoPaid={undoPaid} />

        <div className="mt-5 flex flex-wrap items-start gap-x-[1.125rem] gap-y-10">
          <UtangScale onAdd={(side) => add({ kind: 'utang', side })} onEdit={(utang) => add({ kind: 'utang', utang })} onPay={(utang) => setOpen({ pay: { utang } })} />
          <CategoryLimits onAdd={() => add({ kind: 'limit' })} onEdit={(categoryId) => add({ kind: 'limit', categoryId })} />
        </div>
      </div>

      {open === 'days' ? <ClassDays onClose={close} />
        : open && ('add' in open ? <AddToPlan target={open.add} onClose={close} onPay={(pay) => setOpen({ pay })} /> : <PayDialog payable={open.pay} onClose={close} />)}
    </Page>
  )
}
