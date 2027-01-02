/*
 * PayableForm.tsx · Add to Plan → Bill and School: how much, from which wallet (only what "Paid" starts with), what
 * it's for, when it's due, how often it repeats (bills), and whether its money is set aside now. Money is only set aside if it's really free; the line under the
 * switch says what that does to the daily budget, with the same sum as Home.
 */
import { useState } from 'react'
import { lastUsedWalletId } from '../add/categories.ts'
import { DateBox, TextBox } from '../add/EntryFields.tsx'
import { EntryForm } from '../add/EntryForm.tsx'
import { useWalletMoney } from '../add/useWalletMoney.ts'
import { WalletPicker } from '../add/WalletPicker.tsx'
import { nextBaonDay } from '../budget/allowance.ts'
import { addDays } from '../budget/days.ts'
import { useToday } from '../home/useToday.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import type { PlanFrame } from './AddToPlan.tsx'
import type { Payable } from './PayDialog.tsx'
import { QuietButton, SwitchRow } from './PlanFields.tsx'
import { asideInfo, budgetIf } from './planMath.ts'
import { RepeatPicker, type Repeat } from './RepeatPicker.tsx'
import { categoryOf, kindOf, savedOf, withSaved, type SchoolExpense } from './school.ts'
import { shortDay } from './useSave.ts'
import { tr } from '../i18n/i18n.ts'

/** The form. `item`: the record to change; `startName`: a name to start with. */
export function PayableForm({ kind, item, startName = '', frame, onPay }: { kind: 'bill' | 'school'; item?: SchoolExpense; startName?: string; frame: PlanFrame; onPay: (payable: Payable) => void }) {
  const { wallets, transactions, saveSchoolExpense, removeSchoolExpense } = useSession()
  const { balanceOf } = useWalletMoney()
  const spending = wallets.filter((w) => w.type === 'spending' && !w.archived)
  const { result: today, allowance } = useToday()
  const nextBaon = nextBaonDay(allowance, today.today)
  const [id] = useState(() => item?.id ?? crypto.randomUUID()) // the same one on a second try, so it's never added twice
  const [name, setName] = useState(item?.title ?? startName)
  const [date, setDate] = useState(item?.dueDate ?? addDays(nextBaon, -1))
  const [repeat, setRepeat] = useState<Repeat>(item ? item.repeat ?? 'once' : kind === 'bill' ? 'monthly' : 'once')
  const [walletId, setWalletId] = useState(() => spending.find((w) => w.id === item?.walletId)?.id ?? lastUsedWalletId(transactions, wallets))
  const already = item ? savedOf(item) : 0
  const [aside, setAside] = useState(item && already >= item.estimatedCentavos)
  const [released, setReleased] = useState(false) // switched off by hand: the money goes back to the daily budget
  const { setError, save } = frame
  const wallet = spending.find((w) => w.id === walletId)

  const centavos = frame.amount.centavos ?? 0
  const free = today.readyToSpend
  const info = asideInfo({ amount: centavos, already, date, nextBaon, free, aside: aside ?? undefined, released, editing: !!item })
  const budget = formatPeso(today.dailyBudget)
  const budgetThen = formatPeso(budgetIf(today, already - info.saved))
  const asideText = !info.fits ? tr('Only {0} is free right now', formatPeso(Math.max(0, free)))
    : !today.isClassDay ? tr('Stays in your wallet, out of your daily budget.')
    : info.saved === already ? tr('Daily budget {0}', budget) : tr('Daily budget {0} → {1}', budget, budgetThen)

  /** Checks the form, then adds or changes the record. */
  function submit() {
    const title = name.trim()
    if (!centavos) return setError(tr('Enter about how much it costs.'))
    if (!title) return setError(tr('What is it for?'))
    if (!date) return setError(tr('Pick when it’s due.'))
    const typed = { title, estimatedCentavos: centavos, dueDate: date, walletId, repeat: repeat === 'once' ? undefined : repeat }
    // Changing one keeps what it was (kind, category), so "Once" never turns a bill into a school expense.
    const next: SchoolExpense = item
      ? { ...item, ...typed, kind: kindOf(item), categoryId: categoryOf(item) }
      : { id, template: 'other', status: 'planned', ...typed, kind }
    return save(
      () => saveSchoolExpense(withSaved({ ...next, categoryId: categoryOf(next) }, info.saved)),
      item ? tr('{0} saved', title) : tr('{0} added', title),
      () => (item ? saveSchoolExpense(item) : removeSchoolExpense(id)),
    )
  }

  return (
    <EntryForm {...frame} question={kind === 'bill' ? tr('How much is the bill?') : tr('How much will it cost?')} onSubmit={submit}
      wallet={<WalletPicker label={tr('Pay from')} word={tr('from')} wallets={spending} value={walletId} onChange={setWalletId} balanceOf={balanceOf} money={{ money: wallet ? balanceOf(wallet) : '' }} />}
      action={item ? tr('Save') : centavos ? tr('Add {0}', formatPeso(centavos)) : tr('Add')} ready={!!name.trim() && !!centavos && !!date}
      onDelete={item && (() => save(() => removeSchoolExpense(item.id), tr('{0} deleted', item.title), () => saveSchoolExpense(item)))}>
      <div className="flex gap-2 sm:gap-2.5">
        <TextBox isName label={tr('What for?')} placeholder={kind === 'bill' ? tr('What is it for?') : tr('Project, org fee')} value={name} onChange={(v) => { setName(v); setError('') }} maxLength={60} />
        <DateBox label={tr('Due')} caption={tr('Due')} text={shortDay(date) || tr('Pick')} value={date} onChange={(v) => { setDate(v); setError('') }} />
      </div>
      {kind === 'bill' && <RepeatPicker value={repeat} onChange={setRepeat} date={date} />}
      <SwitchRow title={tr('Set aside now')} text={asideText} checked={info.aside} onChange={(on) => { if (info.fits) { setAside(on); setReleased(!on) } }} />
      {/* Paying saves nothing else, so it's gone once the name, date or repeat was changed. */}
      {item && already < item.estimatedCentavos && name.trim() === item.title && date === item.dueDate && repeat === (item.repeat ?? 'once') && <QuietButton text={tr('Already paid')} onClick={() => onPay({ item, amount: centavos, walletId })} />}
    </EntryForm>
  )
}
