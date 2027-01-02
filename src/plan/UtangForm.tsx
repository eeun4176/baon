/*
 * UtangForm.tsx · Add to Plan → Utang: money borrowed from someone (money in, always held back until it's paid) or
 * lent to someone (money out, not spending). The money moves when it's added: into the wallet for "I owe", out of it for
 * "Owes me". Changing one keeps the day it was logged.
 */
import { useState } from 'react'
import { lastUsedWalletId } from '../add/categories.ts'
import { DateBox, TextBox } from '../add/EntryFields.tsx'
import { EntryForm } from '../add/EntryForm.tsx'
import { useWalletMoney } from '../add/useWalletMoney.ts'
import { WalletPicker } from '../add/WalletPicker.tsx'
import { nextBaonDay } from '../budget/allowance.ts'
import { addDays, manilaDate } from '../budget/days.ts'
import type { Transaction } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import type { Utang } from '../ledger/utang.ts'
import { useSession } from '../session.ts'
import { capsuleStyle } from '../ui/capsule.ts'
import type { PlanFrame } from './AddToPlan.tsx'
import { Hint } from './PlanFields.tsx'
import { shortDay } from './useSave.ts'
import { BagArt, BallArt } from './UtangArt.tsx'
import { tr } from '../i18n/i18n.ts'

const SIDES = [
  { id: 'borrow', name: tr('I owe'), text: tr('I pay it back'), art: <BallArt />, wash: 'health' },
  { id: 'lend', name: tr('Owes me'), text: tr('I get it back'), art: <BagArt />, wash: 'gifts' },
] as const

/** The form. `utang`: the one to change; `startSide`: the side a new one starts on. */
export function UtangForm({ utang, startSide = 'borrow', frame }: { utang?: Utang; startSide?: 'borrow' | 'lend'; frame: PlanFrame }) {
  const { wallets, transactions, allowance, addTransaction, removeTransaction } = useSession()
  const tx = utang?.tx
  const [id] = useState(() => tx?.id ?? crypto.randomUUID()) // the same one on a second try, so it's never added twice
  const [side, setSide] = useState<string>(tx?.kind ?? startSide)
  const [person, setPerson] = useState(tx?.person ?? '')
  const [date, setDate] = useState(() => (tx ? tx.dueDate ?? '' : addDays(nextBaonDay(allowance, manilaDate()), -1)))
  const [walletId, setWalletId] = useState(() => tx?.walletId ?? lastUsedWalletId(transactions, wallets))
  const { balanceOf, moneyAfter } = useWalletMoney(tx?.id)
  const { setError, save } = frame
  const centavos = frame.amount.centavos ?? 0
  const borrowed = side === 'borrow'
  const spending = wallets.filter((w) => w.type === 'spending' && (!w.archived || w.id === tx?.walletId)) // a removed wallet stays listed for its own utang

  /** Checks the form, then adds or changes the entry. */
  function submit() {
    const name = person.trim()
    if (!centavos) return setError(tr('Enter an amount first.'))
    if (!name) return setError(borrowed ? tr('Who did you borrow from?') : tr('Who did you lend to?'))
    if (utang && centavos < utang.paid) return setError(tr('{0} is already paid, so it can’t be less than that.', formatPeso(utang.paid)))
    const next: Transaction = {
      ...(tx ?? { id, kind: borrowed ? 'borrow' : 'lend', occurredAt: new Date().toISOString() }),
      walletId, person: name, amountCentavos: centavos, dueDate: date || undefined,
    }
    return save(() => addTransaction(next), tx ? tr('{0} saved', name) : tr('{0} added', name), () => (tx ? addTransaction(tx) : removeTransaction(id)))
  }

  /** Deletes the entry. Its payments would point at nothing, so they go first (Paid list or History). */
  function remove() {
    if (!tx) return
    if (utang.paid) return setError(tr('Delete the payments for this utang first.'))
    return save(() => removeTransaction(tx.id), tr('{0} deleted', tx.person), () => addTransaction(tx))
  }

  return (
    <EntryForm {...frame} question={borrowed ? tr('How much do you owe?') : tr('How much do they owe you?')} onSubmit={submit} onDelete={tx && remove}
      wallet={<WalletPicker label={borrowed ? tr('Went into') : tr('Came from')} word={borrowed ? tr('into') : tr('from')} wallets={spending} value={walletId} onChange={setWalletId} balanceOf={balanceOf}
        money={moneyAfter(spending.find((w) => w.id === walletId), borrowed ? 1 : -1, frame.amount.centavos)} />}
      action={tx ? tr('Save') : centavos ? tr('Add {0}', formatPeso(centavos)) : tr('Add')} ready={!!person.trim() && !!centavos}>
      {!tx && (
        <div role="group" aria-label={tr('Who owes')} className="grid grid-cols-2 gap-2 sm:gap-2.5">
          {SIDES.map(({ id: key, name, text, art, wash }) => (
            <button key={key} type="button" aria-pressed={side === key} onClick={() => { setSide(key); setError('') }} style={capsuleStyle(wash)}
              className={`flex h-[3.625rem] min-w-0 items-center gap-[0.5625rem] rounded-[1.125rem] bg-page bg-linear-100 from-transparent from-30% to-(--wash) px-2.5 text-left hover:brightness-98 max-[21.875rem]:gap-[0.4375rem] max-[21.875rem]:px-2 sm:h-[4.875rem] sm:gap-[0.8125rem] sm:rounded-[1.375rem] sm:px-3.5 ${side === key ? 'ring-[2.5px] ring-blue' : ''}`}>
              <span className={`grid size-9 shrink-0 place-items-center transition-transform max-[21.875rem]:size-7.5 sm:size-12 [&>svg]:h-full ${side === key ? 'scale-108 -rotate-4' : ''}`}>{art}</span>
              <span className="flex min-w-0 flex-col text-[0.9375rem] leading-tight font-black whitespace-nowrap sm:text-base">{name}<small className="text-xs leading-snug font-bold text-muted max-[21.875rem]:text-[0.71875rem] sm:text-[0.78125rem]">{text}</small></span>
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-2 sm:gap-2.5">
        <TextBox isName label={tr('Who?')} placeholder={tr('Who?')} value={person} onChange={(v) => { setPerson(v); setError('') }} maxLength={40} />
        <DateBox label={borrowed ? tr('Pay back by (optional)') : tr('Expected (optional)')} caption={borrowed ? tr('Pay by') : tr('Expected')} text={shortDay(date) || tr('Anytime')} value={date} onChange={(v) => { setDate(v); setError('') }} />
      </div>
      <Hint>{utang?.paid ? tr('{0} already paid', formatPeso(utang.paid)) : borrowed ? tr('Goes to your wallet, held back until you pay it.') : tr('Leaves your wallet, not counted as spending.')}</Hint>
    </EntryForm>
  )
}
