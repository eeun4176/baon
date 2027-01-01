/*
 * QuickAdd.tsx · Add (or edit) an entry: the most important flow.
 *   Phone: a sheet from the bottom. The amount, the number pad and Save stay in place; only the middle scrolls.
 *   Wider (640px and up): a centered window where typing works right away. The calculator is behind its button,
 *   remembered on this device. Enter saves; Esc closes an open wallet list first, then the window.
 * Money in has a source (allowance, scholarship, salary…); anything but the allowance can be made
 * to "last until" a date. Taking out more than a wallet holds offers two choices: add the
 * missing money as money in first (the usual cause is money in that was never logged), or save anyway.
 * Utang entries are added on Plan; here they can only be fixed (amount, wallet, date, note).
 * A new expense can be split with friends (split.ts): the student's share is the expense, each
 * friend's share is a "Lent" utang, all saved together and undone together.
 * Move covers every pair of wallets, savings to savings too. Balances hidden on Home stay hidden here.
 * Opened from anywhere with the URL "?add=1" (and "&edit=<id>" to fix an entry),
 * so the phone's Back button closes it. Uses the native <dialog> element, which
 * traps focus and handles Esc for keyboard and screen-reader users.
 */
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { afterAllowanceLogged } from '../budget/allowance.ts'
import { spentThisCycle } from '../plan/limits.ts'
import { addDays, manilaDate } from '../budget/days.ts'
import { ADJUST_KINDS, balances, moveKind, SOURCE_LABEL, SOURCES, UTANG_KINDS, type Source, type Transaction, type Wallet } from '../ledger/ledger.ts'
import { isHidden, MASK } from '../home/walletPrefs.ts'
import { AdjustmentDialog } from './AdjustmentDialog.tsx'
import { formatPeso, MAX_CENTAVOS } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon, Segmented, Switch } from '../ui/kit.tsx'
import { CapsuleOption } from '../ui/CategoryCapsule.tsx'
import { capsuleStyle } from '../ui/capsule.ts'
import { Calculator } from './Calculator.tsx'
import { byMostUsed, categoryLabel, categoryStampImage, lastUsedWalletId } from './categories.ts'
import { amountCentavos, centavosToText, displayAmount, isSum, pressKey, spaced, total, type Key } from './keypad.ts'
import { MAX_SPLIT, parseNames, splitBill } from './split.ts'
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

const TYPED: Record<string, Key> = { Backspace: 'back', Delete: 'ac', x: '*', X: '*', ',': '.' } // keyboard keys with another name on the pad
const CALCULATOR_KEY = 'baon.calculator' // 'open' or 'closed', on this device

/** Whether the calculator was left open. First time: open on touch screens, which have no keys to type with. */
function calculatorLeftOpen(): boolean {
  try {
    const saved = localStorage.getItem(CALCULATOR_KEY)
    if (saved) return saved === 'open'
  } catch {
    // can't read it · use the default
  }
  return window.matchMedia('(pointer: coarse)').matches
}

/** The amount's size: smaller when it's long, so ₱9,999,999.99 still fits. */
const amountSize = (shown: string) => (shown.length > 9 ? '2.75rem' : shown.length > 7 ? '3.375rem' : shown.length > 5 ? '4rem' : '4.75rem')

const shortDate = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' })

/** "Borrowed from Mia", "Lent to Carlo"… the line shown instead of the tabs when fixing an utang entry. */
function describeUtang(kind: Transaction['kind'], person: string): string {
  if (kind === 'borrow') return tr('Borrowed from {0}', person)
  if (kind === 'repay') return tr('Paid back to {0}', person)
  if (kind === 'lend') return tr('Lent to {0}', person)
  return tr('{0} paid you back', person)
}

/** "Today", "Yesterday" or "Mon, Nov 9" for the date chip. */
function dateLabel(day: string, today: string): string {
  if (day === today) return tr('Today')
  if (day === addDays(today, -1)) return tr('Yesterday')
  return shortDate.format(new Date(`${day}T00:00:00Z`))
}

/** Add/edit dialog; a "Balance adjusted" entry opens its own small dialog instead (AdjustmentDialog). */
export function QuickAdd(props: { editId: string | null; startMode?: string | null; onClose: () => void }) {
  const editing = useSession().transactions.find((t) => t.id === props.editId)
  return editing && ADJUST_KINDS.has(editing.kind) ? <AdjustmentDialog tx={editing} onClose={props.onClose} /> : <AddDialog {...props} />
}

/** The Add/edit dialog. `editId` pre-fills an existing entry; `startMode` ("?mode=transfer") picks the tab; `onClose` removes "?add" from the URL. */
function AddDialog({ editId, startMode, onClose }: { editId: string | null; startMode?: string | null; onClose: () => void }) {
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
  const [amount, setAmount] = useState(() => (editing ? centavosToText(editing.amountCentavos) : '')) // what's typed: "15.5" or a sum like "200+10%"
  const [categoryId, setCategoryId] = useState(() => editing?.categoryId ?? categories[0].id)
  const [showMore, setShowMore] = useState(() => !!editing?.categoryId && !categories.slice(0, 5).some((c) => c.id === editing.categoryId))
  const [walletId, setWalletId] = useState(() => editing?.walletId ?? lastUsedWalletId(transactions, wallets))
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
  const dateInput = useRef<HTMLInputElement>(null)
  const [calculator, setCalculator] = useState(calculatorLeftOpen)
  const [hot, setHot] = useState<Key | null>(null) // the key just typed on a keyboard
  const tabbed = useRef(false) // moving with the Tab key: Enter then presses the focused button instead of saving
  const onBackdrop = useRef(false) // the press began on the dimmed backdrop, with no wallet list open to close first

  const centavos = amountCentavos(amount) // null while it can't be saved
  const value = total(amount)
  const broken = Number.isNaN(value) ? tr('Can’t divide by 0') : value * 100 > MAX_CENTAVOS ? tr('That’s too much to save') : ''
  const sum = broken || (isSum(amount) ? spaced(amount) : '')
  const shown = broken ? '0' : isSum(amount) ? formatPeso(Math.round(Math.abs(value) * 100)).slice(1) : displayAmount(amount)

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
  const before = balances(wallets, transactions.filter((t) => t.id !== editing?.id)) // without the entry being fixed

  /** A wallet's balance, unless the student hid it on Home. */
  const balanceOf = (w: Wallet) => (isHidden(walletPrefs, w.id) ? MASK : formatPeso(before.get(w.id) ?? 0))
  /** What shows above a wallet: its balance, then what it will have once this entry moves money in (1) or out (-1). */
  function moneyAfter(w: Wallet | undefined, sign: 1 | -1) {
    if (!w) return { money: '' }
    const after = (before.get(w.id) ?? 0) + sign * (centavos ?? 0)
    if (!centavos || isHidden(walletPrefs, w.id)) return { money: balanceOf(w) }
    if (after < 0) return { money: tr('Short by {0}', formatPeso(-after)), short: true }
    return { money: sign < 0 ? tr('{0} left', formatPeso(after)) : tr('{0} after', formatPeso(after)) }
  }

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

  // Open as a modal as soon as it mounts (page behind becomes inert). showModal() focuses the first
  // tab, so move focus to the window itself: typing and Enter then go to the amount and Save.
  // A layout effect: its close() still finds the window on the page, and gives focus back to what opened it.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    el?.focus({ preventScroll: true })
    return () => el?.close()
  }, [])

  /** Applies a number pad key and clears any old error. */
  function press(key: Key) {
    setError('')
    setShort(null)
    setAmount((a) => (key === '=' && amountCentavos(a) === null ? a : pressKey(a, key))) // "=" never folds into an answer that can't be saved
  }

  /** Shows or hides the calculator (wider screens) and remembers it. */
  function toggleCalculator() {
    setCalculator(!calculator)
    try {
      localStorage.setItem(CALCULATOR_KEY, calculator ? 'closed' : 'open')
    } catch {
      // not remembered · fine
    }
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

  // The whole window listens, so typing works without clicking the amount first.
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Tab') return void (tabbed.current = true)
    if (e.key === 'Enter') {
      if (tabbed.current && e.target instanceof HTMLButtonElement) return
      e.preventDefault()
      if (!e.repeat) save()
      return
    }
    // The note and the friends' names take their own letters. The date field is hidden, so digits still go to the amount.
    if (e.target instanceof HTMLInputElement && e.target !== dateInput.current) return
    const key = TYPED[e.key] ?? e.key
    if (!/^(\d|[-+*/.%=]|back|ac)$/.test(key)) return
    e.preventDefault()
    if (!tabbed.current) dialog.current?.focus({ preventScroll: true }) // no focus ring on whatever was clicked last
    press(key as Key)
    setHot(key as Key)
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => {
    if (!hot) return
    const id = window.setTimeout(() => setHot(null), 130)
    return () => window.clearTimeout(id)
  }, [hot])

  const legend = 'mb-2.5 text-sm font-extrabold text-muted max-sm:sr-only'
  const chips = 'grid grid-cols-3 gap-1.5 sm:gap-2'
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

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={editing ? tr('Edit entry') : tr('Add')}
      onCancel={(e) => { e.preventDefault(); onClose() }} // Esc
      onPointerDown={(e) => { tabbed.current = false; onBackdrop.current = e.target === dialog.current && !dialog.current.querySelector('[role="listbox"]') }}
      onClick={(e) => e.target === dialog.current && onBackdrop.current && onClose()}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-clip border-0 bg-transparent p-0 text-ink outline-none open:flex sm:overflow-y-auto sm:px-4 sm:py-8"
    >
      {/* The window clips and never scrolls on phones: focus would scroll it while the sheet is still sliding up.
          Short phones: a smaller amount (--amount), so the pad and Save still fit. */}
      <div className={`group relative mt-auto flex max-h-[calc(100dvh-1.5rem)] w-full animate-sheet flex-col overflow-clip rounded-t-[2rem] bg-card px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1rem)] [--amount:1] max-sm:[@media(max-height:40rem)]:[--amount:0.7] sm:m-auto sm:max-h-none sm:animate-dialog sm:gap-5 sm:overflow-visible sm:rounded-[2.25rem] sm:p-5.5 sm:shadow-2xl sm:transition-[max-width] sm:duration-300 ${calculator ? 'sm:max-w-[56.25rem]' : 'sm:max-w-[35rem]'}`}>
        <div className="flex shrink-0 items-center gap-3">
          {utang
            ? <p className="min-w-0 flex-1 font-extrabold">{describeUtang(utang.kind, utang.person ?? '')}</p>
            : <Segmented options={MODES} value={mode} onChange={changeMode} label={tr('What are you adding?')} className="min-w-0 flex-1 *:flex-1" />}
          <button type="button" onClick={onClose} aria-label={tr('Close')} title={tr('Close (Esc)')} className="grid size-11 shrink-0 place-items-center rounded-full bg-pebble hover:bg-pebble-2">
            <Icon name="x" className="size-5" />
          </button>
        </div>

        <div className={`flex min-h-0 flex-col sm:grid sm:grid-rows-[auto_1fr_auto] ${calculator ? 'sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] sm:gap-x-5' : 'sm:grid-cols-[minmax(0,1fr)]'}`}>
          {/* Amount. Phones: the sum is under it. Wider: it takes the place of the question while the calculator is hidden. */}
          <section className="relative shrink-0 pt-[clamp(0.375rem,2dvh,1.25rem)] pb-1 text-center sm:rounded-[1.625rem] sm:bg-page sm:px-5.5 sm:pt-4.5 sm:pb-3 sm:text-left">
            <div className="flex min-h-5 items-center justify-center gap-3 text-sm leading-5 font-extrabold text-muted sm:justify-start sm:pr-14">
              <p className={sum && !calculator ? 'sm:hidden' : ''}>{copy.question}</p>
              {sum && !calculator && (
                <>
                  <p className={`hidden min-w-0 truncate font-black sm:block ${broken ? 'text-trend-up' : 'text-ink'}`}>{sum}</p>
                  <button type="button" onClick={() => press('ac')} className="hidden shrink-0 text-[0.8125rem] font-black text-blue hover:underline sm:block">{tr('Clear')}</button>
                </>
              )}
            </div>
            <p role="status" style={{ fontSize: `calc(${amountSize(shown)} * var(--amount))` }}
              className="flex h-[calc(5rem*var(--amount))] items-center justify-center leading-none font-black tracking-[-0.045em] whitespace-nowrap sm:justify-start">
              <span className="sr-only">{broken || tr('Amount: {0}', `${value < 0 ? '−' : ''}₱${shown.trim()}`)}</span>
              <span aria-hidden="true" className="mr-1 self-end pb-[0.45em] text-[2rem] leading-none tracking-normal text-muted/80 max-sm:text-[1.625rem]">{value < 0 ? '−₱' : '₱'}</span>
              <span aria-hidden="true" className={amount ? '' : 'text-bar'}>{shown.trim()}</span>
              <span aria-hidden="true" className="add-caret ml-1 hidden h-[0.72em] w-[3px] rounded-full bg-blue sm:block" />
            </p>
            <p aria-hidden="true" className={`h-5 truncate text-sm font-extrabold sm:hidden ${broken ? 'text-trend-up' : 'text-muted'}`}>{sum}</p>
            <button type="button" aria-pressed={calculator} aria-label={tr('Calculator')} title={calculator ? tr('Hide calculator') : tr('Show calculator')} onClick={toggleCalculator}
              className={`absolute top-4 right-4 hidden size-11 place-items-center rounded-[0.9375rem] sm:grid ${calculator ? 'bg-blue text-white' : 'bg-card'}`}>
              <Icon name="calculator" className="size-5" />
            </button>
          </section>

          {/* Phones: the only part that scrolls. */}
          <div className="-mx-4 flex min-h-24 flex-col gap-2.5 overflow-y-auto overscroll-contain px-4 pt-1 pb-4 [scrollbar-width:none] sm:mx-0 sm:min-h-0 sm:gap-4.5 sm:overflow-visible sm:px-0 sm:pt-2.5 sm:pb-0 *:shrink-0">
            <label className="flex h-[2.625rem] cursor-text items-center gap-2.5 rounded-[1.0625rem] bg-page px-4 text-muted focus-within:ring-[2.5px] focus-within:ring-blue sm:h-13.5 sm:rounded-[1.1875rem] sm:px-5">
              <Icon name="pencil" className="size-4 shrink-0" />
              <input data-typing maxLength={200} placeholder={tr('Add a note')} aria-label={tr('Note')} value={note} onChange={(e) => setNote(e.target.value)}
                className="h-full min-w-0 flex-1 bg-transparent text-[0.9375rem] font-extrabold text-ink outline-none placeholder:text-muted" />
            </label>

            {/* Source (money in) and "make it last until" for anything but the allowance */}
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

            {/* Category (expenses) */}
            {mode === 'expense' && !utang && (
              <fieldset className="min-w-0">
                <legend className={legend}>{tr('Category')}</legend>
                <div className={chips} role="radiogroup" aria-label={tr('Category')}>
                  {(showMore ? categories : categories.slice(0, 5)).map((c) => (
                    <CapsuleOption key={c.id} label={c.label} stamp={categoryStampImage(c.id)} selected={categoryId === c.id} onSelect={() => setCategoryId(c.id)} style={capsuleStyle(c.id)} />
                  ))}
                  {!showMore && (
                    <button type="button" onClick={() => setShowMore(true)} className="flex h-10 items-center justify-center gap-1.5 rounded-[0.875rem] bg-pebble text-[0.8125rem] font-black hover:bg-pebble-2 sm:h-13 sm:gap-2 sm:rounded-[1.1875rem] sm:text-base">
                      <Icon name="dots" className="size-4.5" /> {tr('More')}</button>
                  )}
                </div>
                {limit && (
                  <p aria-live="polite" className="mt-2 text-sm font-semibold text-muted">
                    {categoryLabel(categoryId)}: {limitLeft >= 0 ? tr('{0} left of {1} this cycle', formatPeso(limitLeft), formatPeso(limit)) : tr('{0} over this cycle’s {1} limit', formatPeso(-limitLeft), formatPeso(limit))}
                  </p>
                )}
              </fieldset>
            )}

            {/* Move: From and To, every wallet on both sides */}
            {isMove && (
              <div className="flex items-end gap-1.5 sm:gap-2">
                <WalletPicker label={tr('From')} wallets={movable} value={fromWallet} onChange={pickWallet} balanceOf={balanceOf} {...moneyAfter(fromWallet, -1)} />
                <button type="button" onClick={() => to && pickWallet(to.id)} aria-label={tr('Swap From and To')} title={tr('Swap')} className="mb-1.5 grid size-8.5 shrink-0 place-items-center rounded-full bg-blue-tint text-blue sm:size-10">
                  <Icon name="arrow-left-right" className="size-4.5" />
                </button>
                <WalletPicker label={tr('To')} wallets={movable} value={to} onChange={pickTo} balanceOf={balanceOf} alignRight {...moneyAfter(to, 1)} />
              </div>
            )}

            <div className="grid grid-cols-3 items-end gap-2">
              {!isMove && (
                <div className="col-span-2 min-w-0">
                  <WalletPicker label={payLabel} wallets={spending} value={fromWallet} onChange={pickWallet} balanceOf={balanceOf} {...moneyAfter(fromWallet, takesIn ? 1 : -1)} />
                </div>
              )}
              <div className={`min-w-0 ${isMove ? 'col-span-3' : ''}`}>
                <p aria-hidden="true" className="mb-1.5 text-sm font-extrabold text-muted sm:mb-2.5">{tr('Date')}</p>
                <button type="button" aria-label={tr('Date: {0}', dayText)} onClick={() => dateInput.current?.showPicker?.() ?? dateInput.current?.focus()}
                  className="flex h-11.5 w-full min-w-0 items-center gap-2 rounded-[1.0625rem] bg-page px-3 text-sm font-black hover:bg-pebble sm:h-13.5 sm:rounded-[1.1875rem] sm:px-4 sm:text-[0.9375rem]">
                  <Icon name="calendar" className="size-4 shrink-0 max-[22.5rem]:hidden" /> <span className="truncate">{dayText}</span>
                </button>
                <input ref={dateInput} type="date" tabIndex={-1} aria-label={tr('Date')} className="sr-only" max={today} value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
              </div>
            </div>

            {mode === 'income' && !utang && source !== 'allowance' && (
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[0.9375rem] font-black">{tr('Make it last until')}</p>
                    <p className="text-[0.8125rem] font-semibold text-muted">{tr('Spreads it over the coming weeks.')}</p>
                  </div>
                  <Switch label={tr('Make it last until')} checked={spread} onChange={setSpread} />
                </div>
                {spread && (
                  <input type="date" aria-label={tr('Last until')} min={day} value={until} onChange={(e) => e.target.value && setUntil(e.target.value)} className="mt-2.5 min-h-12 w-full rounded-[1.0625rem] bg-page px-4 font-extrabold" />
                )}
              </div>
            )}

            {/* Split the bill: the student paid for friends too; their shares become "Lent" utang. */}
            {canSplit && (
              <div>
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[0.9375rem] font-black">{tr('Split the bill')}</p>
                    <p aria-live="polite" className="text-[0.8125rem] font-semibold text-muted">
                      {shares ? tr('Your share {0} · {1} each for {2}', formatPeso(shares.own), formatPeso(shares.each), friends.join(', ')) : tr('Friends will owe you their share')}</p>
                  </div>
                  <Switch label={tr('Split the bill')} checked={splitOn} onChange={(on) => { setSplitOn(on); setError('') }} />
                </div>
                {splitOn && (
                  <input data-typing maxLength={300} placeholder={tr('Friends’ names, e.g. Mia, Carlo')} aria-label={tr('Who are you splitting with?')} value={splitText} onChange={(e) => { setSplitText(e.target.value); setError('') }}
                    className="mt-2.5 min-h-12 w-full rounded-[1.0625rem] bg-page px-4 text-[0.9375rem] font-extrabold outline-blue placeholder:text-muted" />
                )}
              </div>
            )}
          </div>

          {/* Phones: hides while typing text but keeps its room, which the phone's own keyboard covers. Removing it would
              slide the sheet down in the middle of a tap. It gives its room to the two choices below. */}
          <Calculator sum={sum} hot={hot} onPress={press}
            className={`group-has-[[data-typing]:focus]:max-sm:invisible ${short ? 'max-sm:hidden' : ''} ${calculator ? 'sm:col-start-2 sm:row-span-3 sm:row-start-1 sm:flex' : 'sm:hidden'}`} />

          <div className="shrink-0 pt-2.5 sm:pt-4.5">
            {error && <p role="alert" className="mb-2.5 animate-rise rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}

            {/* Wallet short: usually money in that was never logged, so offer to add it first */}
            {short && !error && (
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
            )}

            {/* Phones: the two choices take Save's place, so they always fit. */}
            <div className={`flex gap-2 ${short && !error ? 'max-sm:hidden' : ''}`}>
              {editing && (
                <button type="button" onClick={remove} className="flex min-h-13 items-center gap-2 rounded-full bg-pebble px-5 font-extrabold hover:bg-pebble-2 sm:min-h-14.5">
                  <Icon name="trash" className="size-5" />
                  <span className="sr-only sm:not-sr-only">{tr('Delete')}</span>
                </button>
              )}
              <button type="button" onClick={() => save()} aria-disabled={!centavos} disabled={busy}
                className="relative min-h-13 flex-1 rounded-full bg-blue px-4 text-[1.0625rem] font-black text-white hover:shadow-[0_10px_24px_-8px_rgba(30,94,255,0.6)] disabled:opacity-40 aria-disabled:opacity-40 aria-disabled:shadow-none sm:min-h-14.5 sm:text-lg">
                {saveText}
                <kbd aria-hidden="true" className="absolute top-1/2 right-3.5 hidden h-7.5 -translate-y-1/2 items-center gap-1 rounded-full bg-white/20 px-2.5 font-sans text-xs font-extrabold sm:flex [@media(pointer:coarse)]:hidden">
                  <Icon name="enter" className="size-3.5" /> {tr('Enter')}</kbd>
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}
