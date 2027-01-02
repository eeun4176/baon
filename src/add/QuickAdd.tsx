/*
 * QuickAdd.tsx · Add (or edit) an entry: the most important flow.
 * The window, the amount, the calculator and Save are EntryForm.tsx, shared with Add to Plan; this file holds the fields
 * and what saving does. Typing an amount works right away; Enter saves; Esc closes an open wallet list first.
 * Money in has a source (allowance, scholarship, salary…); anything but the allowance can be made
 * to "last until" a date. Taking out more than a wallet holds offers two choices: add the
 * missing money as money in first (the usual cause is money in that was never logged), or save anyway.
 * Utang entries are added on Plan; here they can only be fixed (amount, wallet, date, note).
 * A new expense can be split with friends (split.ts): the student's share is the expense, each
 * friend's share is a "Lent" utang, all saved together and undone together.
 * Move covers every pair of wallets, savings to savings too. Balances hidden on Home stay hidden here.
 * Opened from anywhere with the URL "?add=1" (and "&edit=<id>" to fix an entry),
 * so the phone's Back button closes it.
 */
import { useRef, useState } from 'react'
import { afterAllowanceLogged } from '../budget/allowance.ts'
import { spentThisCycle } from '../plan/limits.ts'
import { SwitchRow } from '../plan/PlanFields.tsx'
import { addDays, manilaDate } from '../budget/days.ts'
import { ADJUST_KINDS, moveKind, SOURCE_LABEL, SOURCES, UTANG_KINDS, type Source, type Transaction } from '../ledger/ledger.ts'
import { isHidden } from '../home/walletPrefs.ts'
import { AdjustmentDialog } from './AdjustmentDialog.tsx'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { CapsuleOption } from '../ui/CategoryCapsule.tsx'
import { capsuleStyle } from '../ui/capsule.ts'
import { byMostUsed, categoryLabel, categoryStampImage, lastUsedWalletId } from './categories.ts'
import { DateBox, MoreButton, TextBox } from './EntryFields.tsx'
import { EntryForm, EntrySheet, EntryTabs } from './EntryForm.tsx'
import { centavosToText } from './keypad.ts'
import { MAX_SPLIT, parseNames, splitBill } from './split.ts'
import { useAmount } from './useAmount.ts'
import { useCalculator } from './useCalculator.ts'
import { useWalletMoney } from './useWalletMoney.ts'
import { WalletPicker } from './WalletPicker.tsx'
import { LOCALE, tr } from '../i18n/i18n.ts'

type Mode = 'expense' | 'income' | 'transfer'

const MODES = [
  ['expense', tr('Expense')],
  ['income', tr('Money in')],
  ['transfer', tr('Move')],
] as const

const COPY: Record<Mode, { question: string; action: string }> = {
  expense: { question: tr('How much did you spend?'), action: tr('Save expense') },
  income: { question: tr('How much came in?'), action: tr('Add money') },
  transfer: { question: tr('How much are you moving?'), action: tr('Move money') },
}

/** Add-dialog tab for an entry being edited: any move between wallets opens on Move. */
function modeOf(kind: Transaction['kind']): Mode {
  if (kind === 'income') return 'income'
  return kind === 'transfer' || kind === 'save' || kind === 'withdraw' ? 'transfer' : 'expense'
}

const shortDate = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' })

/** "Borrowed from Mia", "Lent to Carlo"… the line shown instead of the tabs when fixing an utang entry. */
function describeUtang(kind: Transaction['kind'], person: string): string {
  if (kind === 'borrow') return tr('Borrowed from {0}', person)
  if (kind === 'repay') return tr('Paid back to {0}', person)
  if (kind === 'lend') return tr('Lent to {0}', person)
  return tr('{0} paid you back', person)
}

/** "Today", "Yesterday" or "Nov 9" for the date box. */
function dateLabel(day: string, today: string): string {
  if (day === today) return tr('Today')
  if (day === addDays(today, -1)) return tr('Yesterday')
  return shortDate.format(new Date(`${day}T00:00:00Z`))
}

/** Add/edit dialog; a "Balance adjusted" entry opens its own small dialog instead (AdjustmentDialog). */
export function QuickAdd(props: { editId: string | null; startMode?: string | null; startFrom?: string | null; onClose: () => void }) {
  const editing = useSession().transactions.find((t) => t.id === props.editId)
  return editing && ADJUST_KINDS.has(editing.kind) ? <AdjustmentDialog tx={editing} onClose={props.onClose} /> : <AddDialog {...props} />
}

/** The Add/edit dialog. `editId` pre-fills an existing entry; `startMode` ("?mode=transfer") picks the tab and `startFrom` ("&from=<id>") its wallet; `onClose` removes "?add" from the URL. */
function AddDialog({ editId, startMode, startFrom, onClose }: { editId: string | null; startMode?: string | null; startFrom?: string | null; onClose: () => void }) {
  const { wallets, transactions, allowance, limits, walletPrefs, addTransaction, removeTransaction, updateAllowance, showToast } = useSession()
  const today = manilaDate()
  const editing = transactions.find((t) => t.id === editId)
  // Fixing an utang entry: it stays the same kind, with the same person and link.
  const utang = editing && UTANG_KINDS.has(editing.kind) ? editing : null

  // Move: spending and savings wallets. A removed wallet stays listed while its own entry is being fixed,
  // or saving would quietly send that money to another wallet.
  const movable = wallets.filter((w) => !w.archived || w.id === editing?.walletId || w.id === editing?.toWalletId)
  const spending = movable.filter((w) => w.type === 'spending')
  const categories = byMostUsed(transactions)

  const [mode, setMode] = useState<Mode>(() => {
    if (editing) return modeOf(editing.kind)
    return MODES.find(([m]) => m === startMode)?.[0] ?? 'expense'
  })
  const [categoryId, setCategoryId] = useState(() => editing?.categoryId ?? categories[0].id)
  const [showMore, setShowMore] = useState(() => !!editing?.categoryId && !categories.slice(0, 5).some((c) => c.id === editing.categoryId))
  const [walletId, setWalletId] = useState(() => editing?.walletId ?? movable.find((w) => w.id === startFrom)?.id ?? lastUsedWalletId(transactions, wallets))
  const [toWalletId, setToWalletId] = useState(() => editing?.toWalletId ?? spending.find((w) => w.id !== walletId)?.id ?? '')
  const [day, setDay] = useState(() => (editing ? manilaDate(editing.occurredAt) : today))
  const [note, setNote] = useState(editing?.note ?? '')
  const [source, setSource] = useState<Source>(editing?.source ?? 'allowance')
  const [spread, setSpread] = useState(!!editing?.spreadUntil)
  const [until, setUntil] = useState(() => editing?.spreadUntil ?? addDays(today, 29))
  // "Split the bill" (new expenses only): friends' names, comma-separated.
  const [splitOn, setSplitOn] = useState(false)
  const [splitText, setSplitText] = useState('')
  // Taking out more than the wallet holds: what it has now and how much is missing (shows two choices).
  const [short, setShort] = useState<{ has: number; missing: number; name: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const calculator = useCalculator()
  const { before, balanceOf, moneyAfter } = useWalletMoney(editing?.id) // without the entry being fixed
  const amount = useAmount({ dialog, start: editing ? centavosToText(editing.amountCentavos) : '', onEdit: () => { setError(''); setShort(null) }, onEnter: () => dialog.current?.querySelector('form')?.requestSubmit() })
  const { centavos, broken } = amount

  const copy = utang ? { question: tr('How much?'), action: tr('Save changes') } : COPY[mode]
  const canSplit = mode === 'expense' && !editing
  const friends = canSplit && splitOn ? parseNames(splitText) : []
  const shares = friends.length ? splitBill(centavos ?? 0, friends.length) : null
  // Category limit for this allowance cycle: what's left after this entry (if the category has one). A split counts only the student's share.
  const limit = mode === 'expense' && !utang ? limits[categoryId] : undefined
  const limitLeft = limit ? limit - (spentThisCycle(transactions, editing?.id).get(categoryId) ?? 0) - (shares?.own ?? centavos ?? 0) : 0
  const isMove = mode === 'transfer'
  const fromWallet = wallets.find((w) => w.id === walletId)
  const others = movable.filter((w) => w.id !== walletId)
  const to = others.find((w) => w.id === toWalletId) ?? others[0]

  const hiddenFrom = isHidden(walletPrefs, walletId) // the "not enough" message must not give it away either

  /** Picks the wallet money leaves (or arrives in). Picking the other side's wallet swaps the two. */
  function pickWallet(id: string) {
    if (isMove && id === to?.id) setToWalletId(walletId)
    setWalletId(id)
    setShort(null)
    setError('')
  }
  /** Move: picks where the money goes, or swaps when it's the From wallet. */
  function pickTo(id: string) {
    if (id === walletId && to) pickWallet(to.id)
    else setToWalletId(id)
  }

  /** Switches tab; Expense and Money in only use spending wallets, so a savings "From" goes back to one. */
  function changeMode(m: Mode) {
    setMode(m)
    setError('')
    setShort(null)
    if (m !== 'transfer' && fromWallet?.type === 'savings') setWalletId(spending[0]?.id ?? 'cash')
  }

  /**
   * Builds, saves and confirms the entry, then closes with Undo.
   * `how`: 'check' stops at the two choices if the wallet is short; 'anyway' saves as it is;
   * 'topUp' first logs the missing money as money in (source Other), so the wallet ends at ₱0.
   */
  async function save(how: 'check' | 'anyway' | 'topUp' = 'check') {
    if (busy) return
    setError('')
    if (!centavos) return setError(broken || tr('Enter an amount first.'))
    if (isMove && !to) return setError(tr('Add another wallet in Me to move money between wallets.'))
    if (canSplit && splitOn) {
      if (!friends.length) return setError(tr('Type who you’re splitting with, e.g. Mia, Carlo'))
      if (friends.length > MAX_SPLIT) return setError(tr('Split with up to {0} friends at a time.', MAX_SPLIT))
      if (!shares) return setError(tr('That’s too little to split.'))
    }

    const keepTime = editing && manilaDate(editing.occurredAt) === day
    const occurredAt = keepTime ? editing.occurredAt : day === today ? new Date().toISOString() : `${day}T12:00:00+08:00`
    const keepNote = note.trim() ? { note: note.trim() } : {}
    const tx: Transaction = utang
      ? // Utang: same kind, person, due date and link; only amount, wallet, date and note change.
        { id: utang.id, kind: utang.kind, amountCentavos: centavos, walletId, occurredAt, person: utang.person, ...keepNote,
          ...(utang.dueDate ? { dueDate: utang.dueDate } : {}), ...(utang.linkedId ? { linkedId: utang.linkedId } : {}) }
      : {
          id: editing?.id ?? crypto.randomUUID(),
          kind: isMove ? moveKind(fromWallet, to) : mode,
          amountCentavos: shares?.own ?? centavos, // split: only the student's share is spending
          walletId,
          ...(isMove ? { toWalletId: to?.id } : {}),
          ...(mode === 'expense' ? { categoryId } : {}),
          // Keep the link to a paid school expense, or editing would put it back to "Set aside".
          ...(mode === 'expense' && editing?.linkedId ? { linkedId: editing.linkedId } : {}),
          ...(mode === 'income' ? { source } : {}),
          ...(mode === 'income' && source !== 'allowance' && spread ? { spreadUntil: until } : {}),
          occurredAt,
          ...keepNote,
        }

    // Taking out more than the wallet holds: stop and offer two choices (see the panel below).
    const takesOut = tx.kind === 'expense' || tx.kind === 'transfer' || tx.kind === 'save' || tx.kind === 'withdraw' || tx.kind === 'repay' || tx.kind === 'lend'
    const has = before.get(walletId) ?? 0
    const from = wallets.find((w) => w.id === walletId)?.name ?? tr('This wallet')
    if (how === 'check' && takesOut && centavos > has) return setShort({ has, missing: centavos - has, name: from })

    // "Add the missing money in": brings the wallet to exactly ₱0 after this entry (also fixes one already below zero).
    const topUp: Transaction | null = how === 'topUp' && short
      ? { id: crypto.randomUUID(), kind: 'income', source: 'other', amountCentavos: short.missing, walletId, occurredAt, note: tr('Not logged before') }
      : null

    // Split: each friend's share is a "Lent" utang from the same wallet (shows on Plan until they pay back).
    const lends: Transaction[] = shares
      ? friends.map((person) => ({ id: crypto.randomUUID(), kind: 'lend', amountCentavos: shares.each, walletId, occurredAt, person, note: tr('Split: {0}', note.trim() || categoryLabel(categoryId)).slice(0, 200) }))
      : []

    // Logging the allowance here answers "Did your baon arrive?" when Baon is asking or waiting.
    const moved = tx.kind === 'income' && source === 'allowance' && !editing ? afterAllowanceLogged(allowance, today) : null
    setBusy(true)
    try {
      if (topUp) await addTransaction(topUp)
      const added: string[] = []
      try {
        await addTransaction(tx)
        added.push(tx.id)
        for (const lend of lends) {
          await addTransaction(lend)
          added.push(lend.id)
        }
      } catch (e) {
        // Never leave half a split, or money in without the entry it was for.
        for (const id of added) await removeTransaction(id)
        if (topUp) await removeTransaction(topUp.id)
        throw e
      }
      if (moved) await updateAllowance(moved)
    } catch (e) {
      setBusy(false)
      return setError(e instanceof Error ? e.message : tr('Couldn’t save. Try again.'))
    }
    const money = formatPeso(tx.amountCentavos)
    const saved = editing
      ? tr('Changes saved')
      : shares
        ? tr('Saved your {0} · {1} owe you {2} each', money, friends.join(', '), formatPeso(shares.each))
      : {
          expense: tr('Saved {0} · {1}', money, note.trim() || categoryLabel(categoryId)),
          income: tr('Added {0} · {1}', money, SOURCE_LABEL[source]),
          transfer: tr('Moved {0} to {1}', money, to?.name),
        }[mode]
    const message = topUp ? `${hiddenFrom ? tr('Added the missing money to {0}', from) : tr('Added {0} to {1}', formatPeso(topUp.amountCentavos), from)} · ${saved}` : saved
    // One Undo takes back everything this save did (the entry, the added money in, the allowance date).
    const undo = async () => {
      if (editing) await addTransaction(editing)
      else await removeTransaction(tx.id)
      for (const lend of lends) await removeTransaction(lend.id)
      if (topUp) await removeTransaction(topUp.id)
      if (moved) await updateAllowance(allowance)
    }
    onClose()
    showToast({ message, undo })
  }

  /** Deletes the entry being edited, with Undo. */
  async function remove() {
    if (!editing) return
    // An utang with payments: those would point at nothing, so they go first (from History).
    if (transactions.some((t) => t.linkedId === editing.id && (t.kind === 'repay' || t.kind === 'collect'))) return setError(tr('Delete the payments for this utang first.'))
    await removeTransaction(editing.id)
    onClose()
    showToast({ message: tr('Entry deleted'), undo: () => addTransaction(editing) })
  }

  const legend = 'mb-2.5 text-sm font-extrabold text-muted max-sm:sr-only'
  const chips = 'grid grid-cols-3 gap-2'
  const takesIn = mode === 'income' || utang?.kind === 'borrow' || utang?.kind === 'collect'
  const payLabel = utang ? tr('Wallet') : takesIn ? tr('Put it in') : tr('Pay from')
  const dayText = dateLabel(day, today)
  const saveText = busy
    ? tr('Saving…')
    : editing
      ? tr('Save changes')
      : !centavos
        ? copy.action
        : { expense: tr('Save {0}', formatPeso(centavos)), income: tr('Add {0}', formatPeso(centavos)), transfer: tr('Move {0}', formatPeso(centavos)) }[mode]

  const walletPart = isMove ? (
    <div className="flex items-center gap-2">
      <WalletPicker label={tr('From')} wallets={movable} value={walletId} onChange={pickWallet} balanceOf={balanceOf} money={moneyAfter(fromWallet, -1, centavos)} />
      <button type="button" onClick={() => to && pickWallet(to.id)} aria-label={tr('Swap From and To')} title={tr('Swap')} className="relative grid size-8.5 shrink-0 place-items-center rounded-full bg-blue-tint text-blue before:absolute before:-inset-[0.3125rem] sm:size-10">
        <Icon name="arrow-left-right" className="size-4.5" />
      </button>
      <WalletPicker label={tr('To')} wallets={movable} value={to?.id ?? ''} onChange={pickTo} balanceOf={balanceOf} alignRight money={moneyAfter(to, 1, centavos)} />
    </div>
  ) : (
    <WalletPicker label={payLabel} word={takesIn ? tr('into') : tr('from')} wallets={spending} value={walletId} onChange={pickWallet} balanceOf={balanceOf} money={moneyAfter(fromWallet, takesIn ? 1 : -1, centavos)} />
  )

  // Wallet short: usually money in that was never logged, so offer to add it first.
  const ask = short && (
    <div role="alert" className="mb-2.5 animate-rise rounded-3xl bg-page p-4 text-center">
      <p className="font-semibold">
        {hiddenFrom ? tr('{0} doesn’t have enough.', short.name) : short.has > 0
          ? tr('{0} only has {1} ({2} short).', short.name, formatPeso(short.has), formatPeso(short.missing))
          : short.has === 0 ? tr('{0} is empty.', short.name) : tr('{0} is {1} below zero.', short.name, formatPeso(-short.has))}</p>
      <button type="button" onClick={() => save('topUp')} disabled={busy} className="mt-3 min-h-12 w-full rounded-full bg-blue px-4 py-2 leading-tight font-extrabold text-white disabled:opacity-40">
        {hiddenFrom ? tr('Add the missing money in, then save') : tr('Add the missing {0} as money in, then save', formatPeso(short.missing))}</button>
      <button type="button" onClick={() => save('anyway')} disabled={busy} className="mt-2 min-h-12 w-full rounded-full bg-pebble px-4 font-extrabold hover:bg-pebble-2 disabled:opacity-40">
        {tr('Save anyway')}</button>
      <button type="button" onClick={() => setShort(null)} className="mt-1 min-h-11 w-full font-extrabold text-blue sm:hidden">{tr('Change the amount')}</button>
    </div>
  )

  return (
    <EntrySheet dialog={dialog} label={editing ? tr('Edit entry') : tr('Add')} onClose={onClose} calculator={calculator}
      top={utang ? describeUtang(utang.kind, utang.person ?? '') : <EntryTabs options={MODES} value={mode} onChange={changeMode} label={tr('What are you adding?')} />}>
      <EntryForm amount={amount} calculator={calculator} busy={busy} error={error} setError={setError} question={copy.question} wallet={walletPart}
        action={saveText} ready={!!centavos} ask={ask} onSubmit={() => save()} onDelete={editing && remove}>
        <div className="flex gap-2 sm:gap-2.5">
          <TextBox label={tr('Note')} placeholder={tr('Add a note')} icon="pencil" maxLength={200} value={note} onChange={setNote} />
          <DateBox label={tr('Date')} text={dayText} max={today} value={day} onChange={(v) => v && setDay(v)} />
        </div>

        {mode === 'expense' && !utang && (
          <fieldset className="min-w-0">
            <legend className={legend}>{tr('Category')}</legend>
            <div className={chips} role="radiogroup" aria-label={tr('Category')}>
              {(showMore ? categories : categories.slice(0, 5)).map((c) => (
                <CapsuleOption key={c.id} label={c.label} stamp={categoryStampImage(c.id)} selected={categoryId === c.id} onSelect={() => setCategoryId(c.id)} style={capsuleStyle(c.id)} />
              ))}
              {!showMore && <MoreButton onClick={() => setShowMore(true)} />}
            </div>
            {limit && (
              <p aria-live="polite" className="mt-2 text-sm font-semibold text-muted">
                {categoryLabel(categoryId)}: {limitLeft >= 0 ? tr('{0} left of {1} this cycle', formatPeso(limitLeft), formatPeso(limit)) : tr('{0} over this cycle’s {1} limit', formatPeso(-limitLeft), formatPeso(limit))}
              </p>
            )}
          </fieldset>
        )}

        {mode === 'income' && !utang && (
          <fieldset className="min-w-0">
            <legend className={legend}>{tr('Where did it come from?')}</legend>
            <div className={chips} role="radiogroup" aria-label={tr('Where did it come from?')}>
              {SOURCES.map((s) => (
                <CapsuleOption key={s} label={SOURCE_LABEL[s]} stamp={`/icons/stamps/${s}-stamp.svg`} selected={source === s} onSelect={() => setSource(s)} style={capsuleStyle(undefined, s)} />
              ))}
            </div>
          </fieldset>
        )}

        {/* Anything but the allowance can be spread over the coming weeks. */}
        {mode === 'income' && !utang && source !== 'allowance' && (
          <div>
            <SwitchRow title={tr('Make it last until')} text={tr('Spreads it over the coming weeks.')} checked={spread} onChange={setSpread} />
            {spread && (
              <input type="date" aria-label={tr('Last until')} min={day} value={until} onChange={(e) => e.target.value && setUntil(e.target.value)} className="mt-2.5 min-h-12 w-full rounded-[1.125rem] bg-page px-4 font-extrabold" />
            )}
          </div>
        )}

        {/* Split the bill: the student paid for friends too; their shares become "Lent" utang. */}
        {canSplit && (
          <div>
            <SwitchRow title={tr('Split the bill')} text={shares ? tr('Your share {0} · {1} each for {2}', formatPeso(shares.own), formatPeso(shares.each), friends.join(', ')) : tr('Friends will owe you their share')}
              checked={splitOn} onChange={(on) => { setSplitOn(on); setError('') }} />
            {splitOn && (
              <div className="mt-2.5 flex"><TextBox label={tr('Who are you splitting with?')} placeholder={tr('Friends’ names, e.g. Mia, Carlo')} maxLength={300} value={splitText} onChange={(v) => { setSplitText(v); setError('') }} /></div>
            )}
          </div>
        )}
      </EntryForm>
    </EntrySheet>
  )
}
