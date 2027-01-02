/*
 * GoalForm.tsx · Add to Plan → Goal: how much, what the student is saving for, by when (optional), and which Savings
 * wallet it fills. The goal is stored on that wallet and its progress is the wallet's balance, so money goes in with
 * Add → Move. Deleting a goal keeps the wallet and its money.
 */
import { useState } from 'react'
import { DateBox, TextBox } from '../add/EntryFields.tsx'
import { EntryForm } from '../add/EntryForm.tsx'
import { useWalletMoney } from '../add/useWalletMoney.ts'
import { WalletPicker } from '../add/WalletPicker.tsx'
import { addDays, manilaDate } from '../budget/days.ts'
import { balances, type Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { sameName } from '../ui/brand.ts'
import type { PlanFrame } from './AddToPlan.tsx'
import { goalProgress } from './goals.ts'
import { Hint } from './PlanFields.tsx'
import { shortDay } from './useSave.ts'
import { tr } from '../i18n/i18n.ts'

const NEW = 'new' // make a Savings wallet for this goal

/** The wallet without its goal. */
function withoutGoal(wallet: Wallet): Wallet {
  const copy = { ...wallet }
  delete copy.goalName
  delete copy.goalCentavos
  delete copy.goalDate
  return copy
}

/** The form. `wallet`: the one whose goal to change. */
export function GoalForm({ wallet, frame }: { wallet?: Wallet; frame: PlanFrame }) {
  const { wallets, transactions, saveWallet } = useSession()
  const today = manilaDate()
  const open = wallets.filter((w) => w.type === 'savings' && !w.archived && !w.goalCentavos)
  const [newId] = useState(() => crypto.randomUUID()) // the same one on a second try, so it's never added twice
  const [name, setName] = useState(wallet ? wallet.goalName ?? wallet.name : '')
  const [date, setDate] = useState(wallet ? wallet.goalDate ?? '' : addDays(today, 150)) // about five months
  const [walletId, setWalletId] = useState(wallet?.id ?? open[0]?.id ?? NEW)
  const { balanceOf } = useWalletMoney()
  const { setError, save } = frame
  const centavos = frame.amount.centavos ?? 0
  const into = wallet ?? open.find((w) => w.id === walletId)
  const balance = into ? balances(wallets, transactions).get(into.id) ?? 0 : 0
  const weekly = centavos ? goalProgress(balance, centavos, date || undefined, today).perWeek : null

  /** Checks the form, then saves the goal on its wallet. */
  function submit() {
    const goalName = name.trim().replace(/\s+/g, ' ')
    if (!centavos) return setError(tr('Enter how much you want to save.'))
    if (!goalName) return setError(tr('What are you saving for? e.g. Laptop'))
    if (date && date <= today && date !== wallet?.goalDate) return setError(tr('Pick a date after today, or leave it empty.'))
    if (!into && wallets.some((w) => !w.archived && sameName(w.name, goalName))) return setError(tr('You already have a wallet with that name.'))
    const base: Wallet = into ? withoutGoal(into) : { id: newId, name: goalName, type: 'savings', openingCentavos: 0, archived: false }
    const next: Wallet = { ...base, goalName, goalCentavos: centavos, ...(date ? { goalDate: date } : {}) }
    return save(
      () => saveWallet(next),
      wallet ? tr('{0} saved', goalName) : tr('{0} goal added', goalName),
      () => saveWallet(into ?? { ...next, archived: true }), // a wallet is never erased, only put away
    )
  }

  return (
    <EntryForm {...frame} question={tr('How much do you need?')} note={weekly ? tr('{0} a week', formatPeso(weekly)) : undefined} onSubmit={submit}
      wallet={<WalletPicker label={tr('Save in')} word={tr('into')} wallets={wallet ? [wallet] : open} value={walletId} onChange={(v) => { setWalletId(v); setError('') }} locked={!!wallet}
        extra={wallet ? undefined : { id: NEW, name: tr('New wallet'), text: tr('Named after the goal') }} balanceOf={balanceOf} money={{ money: into ? balanceOf(into) : '' }} />}
      action={wallet ? tr('Save') : tr('Set goal')} ready={!!name.trim() && !!centavos}
      onDelete={wallet && (() => save(() => saveWallet(withoutGoal(wallet)), tr('Goal removed. Your savings stay.'), () => saveWallet(wallet)))}>
      <div className="flex gap-2 sm:gap-2.5">
        <TextBox isName label={tr('Saving for?')} placeholder={tr('Saving for what?')} value={name} onChange={(v) => { setName(v); setError('') }} maxLength={40} />
        <DateBox label={tr('By (optional)')} caption={tr('By')} text={shortDay(date) || tr('Anytime')} value={date} onChange={(v) => { setDate(v); setError('') }} />
      </div>
      <Hint>{tr('Add → Move puts money toward it.')}</Hint>
    </EntryForm>
  )
}
