/*
 * AllowanceCheckIn.tsx — "Did your baon arrive?" Shown on Home
 * instead of the safe-to-spend hero once the next allowance date is reached:
 *   Yes, ₱1,500   logs the allowance as income and moves the next date one cycle ahead
 *   Not yet       "When do you think it'll come?" Tomorrow / In 3 days / In a week: what's left is
 *                 split over those days and Baon asks again then (Home has "My baon came" meanwhile).
 *                 The usual day is kept (lateFrom), so a late baon doesn't shift the schedule.
 *   It was a different amount → pick amount, wallet and the next date
 * Plus "Left from last week ₱95" — the new daily budget starts once the baon is in.
 * Every answer can be undone.
 */
import { useState, type FormEvent } from 'react'
import { acceptTyped, centavosToText } from '../add/keypad.ts'
import { advanceNextDate, FREQUENCIES } from '../budget/allowance.ts'
import { addDays, weekday } from '../budget/days.ts'
import { isAllowance } from '../ledger/ledger.ts'
import { formatPeso, parsePeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { BigMoney, Card } from '../ui/kit.tsx'
import { Modal } from '../ui/Modal.tsx'
import type { Today } from './useToday.ts'
import { LOCALE, tr } from '../i18n/i18n.ts'

const field = 'mt-1.5 block min-h-12 w-full rounded-2xl bg-page px-4 text-lg font-semibold text-ink outline-none focus:ring-2 focus:ring-blue/40'
const label = 'block font-extrabold text-muted'
// "Left from last week ₱95", worded for each allowance frequency.
const LEFT_FROM = { daily: tr('yesterday'), weekly: tr('last week'), biweekly: tr('the last 2 weeks'), monthly: tr('last month'), irregular: tr('your last baon') } as const

const WAIT = [[tr('Tomorrow'), 1], [tr('In 3 days'), 3], [tr('In a week'), 7]] as const
const DAY_NAMES = [tr('Sun'), tr('Mon'), tr('Tue'), tr('Wed'), tr('Thu'), tr('Fri'), tr('Sat')]
const shortDate = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short', day: 'numeric' })

/** "Sat, Nov 14" for a Manila day. */
function dayText(day: string): string {
  return `${DAY_NAMES[weekday(day)]}, ${shortDate.format(new Date(`${day}T00:00:00Z`))}`
}

/**
 * "Did your baon arrive?" card + "Left from last week". `onCancel`: opened early from Home
 * ("My baon came") — then "Not yet" just goes back.
 */
export function AllowanceCheckIn({ t, onCancel }: { t: Today; onCancel?: () => void }) {
  const { allowance, wallets, transactions, addTransaction, removeTransaction, updateAllowance, showToast } = useSession()
  const [asking, setAsking] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [busy, setBusy] = useState(false)
  const today = t.result.today
  const usual = allowance.amountCentavos
  const next = advanceNextDate(allowance, today)
  const spending = wallets.filter((w) => w.type === 'spending' && !w.archived)
  // Where the last allowance went (often Cash, sometimes GCash), else Cash.
  const lastIncome = [...transactions].reverse().find((tx) => isAllowance(tx) && spending.some((w) => w.id === tx.walletId))
  const defaultWallet = lastIncome?.walletId ?? spending.find((w) => w.id === 'cash')?.id ?? spending[0]?.id ?? 'cash'
  const frequency = FREQUENCIES.find(([id]) => id === allowance.frequency)![1]

  /** Logs the allowance and moves the next date; Undo removes both. Throws a friendly message on failure. */
  async function receive(amountCentavos: number, walletId: string, nextDate: string) {
    const before = allowance
    const id = crypto.randomUUID()
    await addTransaction({ id, kind: 'income', source: 'allowance', amountCentavos, walletId, occurredAt: new Date().toISOString(), note: tr('Allowance') })
    try {
      await updateAllowance({ ...allowance, nextDate, lateFrom: undefined })
    } catch (e) {
      await removeTransaction(id) // never leave the money added without moving the date
      throw e
    }
    showToast({
      message: tr('Added {0} to {1}', formatPeso(amountCentavos), wallets.find((w) => w.id === walletId)?.name ?? tr('your wallet')),
      undo: async () => {
        await removeTransaction(id)
        await updateAllowance(before)
      },
    })
  }

  /** "Yes, ₱1,500" — one tap when the amount and next date are known, else ask. */
  async function yes() {
    if (!usual || !next) return setAsking(true)
    setBusy(true)
    try {
      await receive(usual, defaultWallet, next)
    } catch {
      showToast({ message: tr('Couldn’t save. Try again.') })
    } finally {
      setBusy(false)
    }
  }

  /** "Not yet" → expected in `days`: what's left covers the days until then; asks again that day. */
  async function wait(days: number) {
    const before = allowance
    const nextDate = addDays(today, days)
    setBusy(true)
    try {
      await updateAllowance({ ...allowance, nextDate, lateFrom: allowance.lateFrom ?? allowance.nextDate })
      setWaiting(false)
      showToast({ message: days === 1 ? tr('We’ll ask tomorrow') : tr('We’ll ask on {0}', DAY_NAMES[weekday(nextDate)]), undo: () => updateAllowance(before) })
    } catch {
      showToast({ message: tr('Couldn’t save. Try again.') })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="animate-rise px-5 py-7 text-center lg:px-7 lg:text-left">
        <p className="text-sm font-extrabold tracking-[0.12em] text-blue uppercase">{tr('Allowance day')}</p>
        <h2 className="mt-2 text-[clamp(1.6rem,7vw,2.1rem)] leading-tight font-black">{tr('Did your baon arrive?')}</h2>
        <p className="mt-1 font-semibold text-muted">
          {frequency}
          {usual ? tr(' · Usually {0}', formatPeso(usual)) : ''}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 lg:max-w-md">
          <button type="button" disabled={busy} onClick={yes} className="min-h-14 rounded-full bg-blue px-3 text-lg font-extrabold whitespace-nowrap text-white disabled:opacity-60">
            {usual ? tr('Yes, {0}', formatPeso(usual)) : tr('Yes')}
          </button>
          <button type="button" disabled={busy} onClick={onCancel ?? (() => setWaiting(true))} className="min-h-14 rounded-full bg-pebble px-3 text-lg font-extrabold hover:bg-pebble-2 disabled:opacity-60">
            {tr('Not yet')}</button>
        </div>
        <button type="button" onClick={() => setAsking(true)} className="mt-3 min-h-11 font-extrabold text-blue hover:underline">
          {tr('It was a different amount')}</button>
      </Card>

      <Card className="animate-rise px-5 py-7 text-center lg:px-7 lg:text-left">
        <p className="text-[1.0625rem] font-extrabold text-muted">{tr('Left from {0}', LEFT_FROM[allowance.frequency])}</p>
        <p className="mt-1"><BigMoney centavos={Math.max(0, t.result.readyToSpend)} className="text-[clamp(3rem,18vw,4.5rem)]" /></p>
        <p className="mx-auto mt-2 max-w-xs font-semibold text-muted lg:mx-0">{tr('Your new daily budget starts once your baon is in.')}</p>
      </Card>

      {waiting && (
        <Modal title={tr('When do you think it’ll come?')} onClose={() => setWaiting(false)}>
          <p className="font-semibold text-muted">{tr('What’s left is split over those days.')}</p>
          <div className="mt-5 grid gap-2.5">
            {WAIT.map(([text, days]) => (
              <button key={days} type="button" disabled={busy} onClick={() => wait(days)} className="flex min-h-13 items-center justify-between rounded-full bg-pebble px-5 text-lg font-extrabold hover:bg-pebble-2 disabled:opacity-60">
                {text} <span className="text-base font-semibold text-muted">{dayText(addDays(today, days))}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}
      {asking && <ReceivedDialog today={today} defaultWallet={defaultWallet} suggestedNext={next} onReceive={receive} onClose={() => setAsking(false)} />}
    </div>
  )
}

/** "It was a different amount": amount, which wallet, and the next allowance date. */
function ReceivedDialog({ today, defaultWallet, suggestedNext, onReceive, onClose }: {
  today: string
  defaultWallet: string
  suggestedNext: string | null
  onReceive: (amount: number, walletId: string, nextDate: string) => Promise<void>
  onClose: () => void
}) {
  const { allowance, wallets } = useSession()
  const spending = wallets.filter((w) => w.type === 'spending' && !w.archived)
  const [amount, setAmount] = useState(allowance.amountCentavos ? centavosToText(allowance.amountCentavos) : '')
  const [walletId, setWalletId] = useState(defaultWallet)
  const [nextDate, setNextDate] = useState(suggestedNext ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const irregular = allowance.frequency === 'irregular'

  /** Validates, then logs it. */
  async function save(e: FormEvent) {
    e.preventDefault()
    const centavos = parsePeso(amount)
    if (!centavos) return setError(tr('Enter how much you got.'))
    if (!nextDate || nextDate <= today) return setError(irregular ? tr('Pick the day this baon should last until (after today).') : tr('Pick when your next baon comes (after today).'))
    setBusy(true)
    try {
      await onReceive(centavos, walletId, nextDate)
      onClose()
    } catch (err) {
      setBusy(false)
      setError(err instanceof Error ? err.message : tr('Couldn’t save. Try again.'))
    }
  }

  return (
    <Modal title={tr('How much did you get?')} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <label className={label}>
          {tr('Amount')}<span className={`${field} flex items-center gap-1`}>
            <span className="text-muted" aria-hidden="true">₱</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              placeholder="0"
              value={amount}
              onChange={(e) => { const v = acceptTyped(e.target.value); if (v !== null) { setAmount(v); setError('') } }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-pebble-2"
            />
          </span>
        </label>
        {spending.length > 1 && (
          <>
            <p className={`${label} mt-4`}>{tr('Added to')}</p>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={tr('Added to')}>
              {spending.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  role="radio"
                  aria-checked={walletId === w.id}
                  onClick={() => setWalletId(w.id)}
                  className={`min-h-11 rounded-full px-4 font-extrabold ${walletId === w.id ? 'bg-ink text-card' : 'bg-pebble hover:bg-pebble-2'}`}
                >
                  {w.name}
                </button>
              ))}
            </div>
          </>
        )}
        <label className={`${label} mt-4`}>
          {irregular ? tr('Make it last until') : tr('Next baon')}
          <input type="date" min={addDays(today, 1)} value={nextDate} onChange={(e) => { setNextDate(e.target.value); setError('') }} className={field} />
        </label>
        {error && <p role="alert" className="mt-4 rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
        <div className="mt-5 flex">
          <button type="submit" disabled={busy} className="min-h-13 flex-1 rounded-full bg-blue px-6 text-lg font-extrabold text-white disabled:opacity-60">
            {tr('Add to my money')}</button>
        </div>
      </form>
    </Modal>
  )
}
