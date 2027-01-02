/*
 * PayDialog.tsx · "Paid" on Plan: how much was really paid and through which wallet.
 *   Bill or school expense: logs the expense, which uses up what was set aside for it. A repeating one gets its next copy.
 *   Utang: logs the payment, any amount up to what's left ("You owe" pays back, "Owed to you" gets paid).
 * Laid out like Add entry: the amount, the wallet under it, and the calculator.
 */
import { useRef, useState } from 'react'
import { lastUsedWalletId } from '../add/categories.ts'
import { EntryForm, EntrySheet } from '../add/EntryForm.tsx'
import { centavosToText } from '../add/keypad.ts'
import { useAmount } from '../add/useAmount.ts'
import { useCalculator } from '../add/useCalculator.ts'
import { useWalletMoney } from '../add/useWalletMoney.ts'
import { WalletPicker } from '../add/WalletPicker.tsx'
import type { Transaction } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import type { Utang } from '../ledger/utang.ts'
import { useSession } from '../session.ts'
import { Hint } from './PlanFields.tsx'
import { categoryOf, copyToAdd, savedOf, type SchoolExpense } from './school.ts'
import { shortDay, useSave } from './useSave.ts'
import { tr } from '../i18n/i18n.ts'

/** What's being paid: a bill or school expense (`amount`, `walletId`: what its form just had), or an utang. */
export type Payable = { item: SchoolExpense; amount?: number; walletId?: string } | { utang: Utang }

/** What the form needs to know, whatever is being paid. */
interface Payment {
  title: string
  hint: string
  action: string
  amount: number // centavos to start with
  most?: number // utang: never more than what's left
  walletId: string
  walletLabel: string
  takesIn?: boolean // the money comes in, not out
  tx: Omit<Transaction, 'id' | 'amountCentavos' | 'walletId' | 'occurredAt'>
  done: (centavos: number) => string // the toast
}

/** The pop-up. */
export function PayDialog({ payable, onClose }: { payable: Payable; onClose: () => void }) {
  const { wallets, transactions, schoolExpenses, addTransaction, removeTransaction, saveSchoolExpense, removeSchoolExpense } = useSession()
  const [p] = useState((): Payment => {
    const lastUsed = lastUsedWalletId(transactions, wallets)
    if ('item' in payable) {
      const { item } = payable, saved = savedOf(item)
      const planned = wallets.find((w) => w.id === (payable.walletId ?? item.walletId) && w.type === 'spending' && !w.archived)
      return {
        title: tr('Pay {0}', item.title), action: tr('Mark paid'), amount: payable.amount || item.estimatedCentavos, walletId: planned?.id ?? lastUsed, walletLabel: tr('Paid from'),
        hint: saved ? tr('Logs the expense and uses the {0} you set aside.', formatPeso(saved)) : tr('Logs it as an expense.'),
        tx: { kind: 'expense', categoryId: categoryOf(item), note: item.title, linkedId: item.id },
        done: () => tr('{0} paid', item.title),
      }
    }
    const { tx, owe, left } = payable.utang, person = tx.person ?? ''
    const sameWallet = wallets.some((w) => w.id === tx.walletId && !w.archived)
    return {
      title: owe ? tr('Pay back {0}', person) : tr('{0} paid you back', person), action: owe ? tr('Pay back') : tr('Got paid'),
      hint: tr('{0} left of {1}.', formatPeso(left), formatPeso(tx.amountCentavos)), amount: left, most: left,
      walletId: sameWallet ? tx.walletId : lastUsed, walletLabel: owe ? tr('Paid from') : tr('Went into'), takesIn: !owe,
      tx: { kind: owe ? 'repay' : 'collect', person, linkedId: tx.id },
      done: (centavos) => !owe ? tr('{0} is back in your baon', formatPeso(centavos)) : centavos < left ? tr('Paid {0} back to {1}', formatPeso(centavos), person) : tr('{0} paid back', person),
    }
  })
  const [id] = useState(() => crypto.randomUUID()) // the same one on a second try, so it's never paid twice
  const [walletId, setWalletId] = useState(p.walletId)
  const dialog = useRef<HTMLDialogElement>(null)
  const calculator = useCalculator()
  const { balanceOf, moneyAfter } = useWalletMoney()
  const { busy, error, setError, save } = useSave(onClose)
  const amount = useAmount({ dialog, start: centavosToText(p.amount), onEdit: () => setError(''), onEnter: () => dialog.current?.querySelector('form')?.requestSubmit() })
  const { centavos } = amount
  const spending = wallets.filter((w) => w.type === 'spending' && !w.archived)

  /** Logs the payment, and the next copy of a repeating bill. If the copy can't be saved, neither is the payment. */
  function submit() {
    if (!centavos) return setError(tr('Enter an amount first.'))
    if (p.most !== undefined && centavos > p.most) return setError(tr('That’s more than the {0} left.', formatPeso(p.most)))
    const copy = 'item' in payable ? copyToAdd(payable.item, schoolExpenses) : null
    const next = copy ? ` · ${tr('Next one due {0}', shortDay(copy.dueDate))}` : ''
    return save(
      async () => {
        await addTransaction({ ...p.tx, id, amountCentavos: centavos, walletId, occurredAt: new Date().toISOString() })
        try {
          if (copy) await saveSchoolExpense(copy)
        } catch (failed) {
          await removeTransaction(id)
          throw failed
        }
      },
      p.done(centavos) + next,
      async () => {
        await removeTransaction(id)
        if (copy) await removeSchoolExpense(copy.id)
      },
    )
  }

  return (
    <EntrySheet centered dialog={dialog} label={p.title} top={p.title} onClose={onClose} calculator={calculator}>
      <EntryForm {...{ amount, calculator, busy, error, setError }} question={tr('How much?')} onSubmit={submit}
        wallet={<WalletPicker label={p.walletLabel} word={p.takesIn ? tr('into') : tr('from')} wallets={spending} value={walletId} onChange={setWalletId} balanceOf={balanceOf}
          money={moneyAfter(spending.find((w) => w.id === walletId), p.takesIn ? 1 : -1, centavos)} />}
        action={centavos ? `${p.action} · ${formatPeso(centavos)}` : p.action} ready={!!centavos}>
        <div className="text-center"><Hint>{p.hint}</Hint></div>
      </EntryForm>
    </EntrySheet>
  )
}
