/*
 * AddToPlan.tsx · The one window for everything on Plan: a bill, a school expense, an utang, a savings goal or a
 * category limit. New: tabs on top pick which one. Tapping a record's name opens the same window to change or delete it.
 * It holds what the tabs share (the amount, the calculator, saving); each tab's form is its own file (PayableForm,
 * UtangForm, GoalForm, LimitForm), laid out by add/EntryForm.tsx, the same as Add entry.
 */
import { useRef, useState } from 'react'
import { categoryLabel } from '../add/categories.ts'
import { centavosToText } from '../add/keypad.ts'
import { EntrySheet, EntryTabs, type Frame } from '../add/EntryForm.tsx'
import { useAmount } from '../add/useAmount.ts'
import { useCalculator } from '../add/useCalculator.ts'
import type { Wallet } from '../ledger/ledger.ts'
import type { Utang } from '../ledger/utang.ts'
import { useSession } from '../session.ts'
import { GoalForm } from './GoalForm.tsx'
import { LimitForm } from './LimitForm.tsx'
import type { Payable } from './PayDialog.tsx'
import { PayableForm } from './PayableForm.tsx'
import type { SchoolExpense } from './school.ts'
import { useSave, type Saving } from './useSave.ts'
import { UtangForm } from './UtangForm.tsx'
import { tr } from '../i18n/i18n.ts'

const KINDS = [['bill', tr('Bill')], ['school', tr('School')], ['utang', tr('Utang')], ['goal', tr('Goal')], ['limit', tr('Limit')]] as const

/** What the window opens with: a tab (and maybe a name), or the record to change. */
export interface AddTarget {
  kind: (typeof KINDS)[number][0]
  name?: string
  school?: SchoolExpense // bills too
  utang?: Utang
  side?: 'borrow' | 'lend' // a new utang starts on this side
  wallet?: Wallet // the goal is on this Savings wallet
  categoryId?: string // the limit is on this category
}

/** What each tab's form gets: what every form shares, and how to save. */
export type PlanFrame = Frame & Saving

/** The pop-up. `onPay`: "Already paid" on a bill or school expense. */
export function AddToPlan({ target, onClose, onPay }: { target: AddTarget; onClose: () => void; onPay: (payable: Payable) => void }) {
  const { school, utang, wallet, categoryId } = target
  const { limits } = useSession()
  const dialog = useRef<HTMLDialogElement>(null)
  const [kind, setKind] = useState(target.kind)
  const calculator = useCalculator()
  const saving = useSave(onClose)
  const saved = school?.estimatedCentavos ?? utang?.tx.amountCentavos ?? wallet?.goalCentavos ?? (categoryId && limits[categoryId])
  const amount = useAmount({ dialog, start: saved ? centavosToText(saved) : '', onEdit: () => saving.setError(''), onEnter: enter })
  const editing = school?.title ?? utang?.tx.person ?? wallet?.goalName ?? wallet?.name ?? (categoryId && tr('{0} limit', categoryLabel(categoryId)))
  const title = editing ? tr('Edit {0}', editing) : tr('Add to Plan')
  const frame = { amount, calculator, ...saving }

  /** Enter goes to the name while it's empty, else saves. */
  function enter() {
    const name = dialog.current?.querySelector<HTMLInputElement>('input[data-name]')
    if (name && !name.value.trim() && document.activeElement !== name) name.focus()
    else dialog.current?.querySelector('form')?.requestSubmit()
  }

  return (
    <EntrySheet dialog={dialog} label={title} onClose={onClose} calculator={calculator}
      top={editing ? title : <EntryTabs many options={KINDS} value={kind} onChange={(k) => { setKind(k); saving.setError('') }} label={tr('What to add')} />}>
      {(kind === 'bill' || kind === 'school') && <PayableForm key={kind} kind={kind} item={school} startName={kind === target.kind ? target.name : undefined} onPay={onPay} frame={frame} />}
      {kind === 'utang' && <UtangForm utang={utang} startSide={target.side} frame={frame} />}
      {kind === 'goal' && <GoalForm wallet={wallet} frame={frame} />}
      {kind === 'limit' && <LimitForm categoryId={categoryId} frame={frame} />}
    </EntrySheet>
  )
}
