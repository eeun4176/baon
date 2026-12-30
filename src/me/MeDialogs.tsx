/*
 * MeDialogs.tsx · Pop-ups on the Me tab:
 *   AllowanceDialog  edit usual amount, how often and the next allowance date
 *                    (class days and breaks are edited on Plan)
 *   WalletDialog     add a spending or savings wallet (with what's in it now) behind a live card preview,
 *                    rename, recolor, remove an empty one (it's archived so old entries keep their wallet name),
 *                    or (every wallet but Cash) "Match my balance": type what the bank/e-wallet app shows and the
 *                    difference is saved as one entry; when it went up, the student says if it was Interest
 *                    (counted on the card as interest earned this year) or money never logged.
 * Both save through the session, so Home's budget updates at once, with Undo.
 */
import { useState, type FormEvent } from 'react'
import { acceptTyped, centavosToText } from '../add/keypad.ts'
import { FREQUENCIES, type Allowance } from '../budget/allowance.ts'
import { manilaDate } from '../budget/days.ts'
import { balances, interestEarned, interestEstimate, MAX_RATE, tooMuchInterest, type Transaction, type Wallet } from '../ledger/ledger.ts'
import { formatPeso, parsePeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon, Segmented } from '../ui/kit.tsx'
import { CARD_COLORS, sameBrand, sameName, suggestType, walletStyle } from '../ui/brand.ts'
import { WalletCard } from '../ui/WalletCard.tsx'
import { Modal } from '../ui/Modal.tsx'
import { tr } from '../i18n/i18n.ts'

const field = 'mt-1.5 block min-h-12 w-full rounded-2xl bg-page px-4 text-lg font-semibold text-ink outline-none focus:ring-2 focus:ring-blue/40'
const label = 'block font-extrabold text-muted'
const pill = (on: boolean) => `min-h-11 rounded-full px-4 font-extrabold ${on ? 'bg-ink text-card' : 'bg-pebble hover:bg-pebble-2'}`
const mainButton = 'min-h-13 flex-1 rounded-full bg-blue px-6 text-lg font-extrabold text-white disabled:opacity-60'

/** Peso amount box (typed, centavos allowed). */
function PesoInput({ text, value, onChange, placeholder = '0' }: { text: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className={label}>
      {text}
      <span className={`${field} flex items-center gap-1`}>
        <span className="text-muted" aria-hidden="true">₱</span>
        <input
          inputMode="decimal"
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onChange={(e) => { const t = acceptTyped(e.target.value); if (t !== null) onChange(t) }}
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-pebble-2"
        />
      </span>
    </label>
  )
}

/** Error line above the main button. */
/** Scrolls a message into view when it appears: in a tall dialog it could open below the screen. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

const ErrorLine = ({ text }: { text: string }) => (text ? <p ref={reveal} role="alert" className="mt-4 rounded-2xl bg-pebble p-3 text-center font-semibold">{text}</p> : null)

/** Edit allowance: amount, frequency, next date. */
export function AllowanceDialog({ onClose }: { onClose: () => void }) {
  const { allowance, updateAllowance, showToast } = useSession()
  const [amount, setAmount] = useState(allowance.amountCentavos ? centavosToText(allowance.amountCentavos) : '')
  const [frequency, setFrequency] = useState<Allowance['frequency']>(allowance.frequency)
  const [nextDate, setNextDate] = useState(allowance.nextDate)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const today = manilaDate()

  /** Validates and saves; the daily budget follows right away. */
  async function save(e: FormEvent) {
    e.preventDefault()
    const centavos = amount.trim() === '' ? 0 : parsePeso(amount)
    if (centavos === null || (centavos === 0 && frequency !== 'irregular')) return setError(tr('Enter how much you usually get.'))
    if (!nextDate || nextDate <= today) return setError(frequency === 'irregular' ? tr('Pick a day after today to make it last until.') : tr('Pick when your next baon comes (after today).'))
    const before = allowance
    setBusy(true)
    try {
      await updateAllowance({ ...allowance, amountCentavos: centavos, frequency, nextDate, lateFrom: undefined })
    } catch {
      setBusy(false)
      return setError(tr('Couldn’t save. Try again.'))
    }
    onClose()
    showToast({ message: tr('Allowance updated · Daily budget recalculated'), undo: () => updateAllowance(before) })
  }

  return (
    <Modal title={tr('Edit allowance')} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <PesoInput text={tr('Usual amount')} value={amount} onChange={(v) => { setAmount(v); setError('') }} placeholder={frequency === 'irregular' ? tr('It varies') : '0'} />
        <p className={`${label} mt-4`}>{tr('How often')}</p>
        <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={tr('How often')}>
          {FREQUENCIES.map(([id, text]) => (
            <button key={id} type="button" role="radio" aria-checked={frequency === id} onClick={() => { setFrequency(id); setError('') }} className={pill(frequency === id)}>
              {text}
            </button>
          ))}
        </div>
        <label className={`${label} mt-4`}>
          {frequency === 'irregular' ? tr('Make it last until') : tr('Next allowance')}
          <input type="date" min={today} value={nextDate} onChange={(e) => { setNextDate(e.target.value); setError('') }} className={field} />
        </label>
        <p className="mt-3 text-sm font-semibold text-muted">{tr('Class days and breaks are on the Plan tab.')}</p>
        <ErrorLine text={error} />
        <div className="mt-5 flex">
          <button type="submit" disabled={busy} className={mainButton}>{tr('Save')}</button>
        </div>
      </form>
    </Modal>
  )
}

const COLOR_NAMES: Record<(typeof CARD_COLORS)[number], string> = {
  '#1E5EFF': tr('Blue'),
  '#1B7A3E': tr('Green'),
  '#C8102E': tr('Red'),
  '#F5A524': tr('Yellow'),
  '#6B2BD9': tr('Purple'),
  '#01A3A4': tr('Teal'),
  '#D6336C': tr('Pink'),
  '#30343B': tr('Gray'),
}

/**
 * Add a wallet (spending or savings), or rename / recolor / remove one. Cash and the first Savings can't be removed.
 * A live card preview shows the detected bank or e-wallet; the student can pick another color.
 */
export function WalletDialog({ wallet, onClose }: { wallet?: Wallet; onClose: () => void }) {
  const { wallets, transactions, saveWallet, addTransaction, removeTransaction, showToast } = useSession()
  const [name, setName] = useState(wallet?.name ?? '')
  const [opening, setOpening] = useState('')
  const [pickedType, setPickedType] = useState<Wallet['type'] | null>(null) // null = follow the name
  const [color, setColor] = useState(wallet?.color) // undefined = the brand's color
  const [matching, setMatching] = useState(false) // "Match my balance" is open
  const [actual, setActual] = useState('')
  const [reason, setReason] = useState<'interest' | 'unlogged'>(wallet?.type === 'savings' ? 'interest' : 'unlogged')
  const [error, setError] = useState('')
  const [nameError, setNameError] = useState('') // shown right under Name
  const [busy, setBusy] = useState(false)
  const [twin, setTwin] = useState<Wallet | null>(null) // a wallet at the same bank, waiting for "Add anyway"
  const [rateText, setRateText] = useState(wallet?.interestRate ? String(wallet.interestRate) : '')
  const [tooMuch, setTooMuch] = useState(false) // "Interest" more than a year's worth: waiting for the student's answer
  const rate = Number(rateText) || undefined // '' and 0 = no rate
  const canRate = wallet?.id !== 'cash' // cash pays no interest
  const all = balances(wallets, transactions)
  const balance = wallet ? all.get(wallet.id) ?? 0 : 0
  const type = wallet?.type ?? pickedType ?? suggestType(name)
  const removable = !!wallet && wallet.id !== 'cash' && wallet.id !== 'savings'
  // Cash is off because unlogged expenses should be logged, not adjusted.
  const canMatch = !!wallet && wallet.id !== 'cash'
  const real = parsePeso(actual)
  const higher = real !== null && real > balance // only money going up can be interest
  const estimate = interestEstimate(wallet ? balance : parsePeso(opening) ?? 0, rate)

  /** Saves the wallet, with Undo. */
  async function store(next: Wallet, message: string) {
    setBusy(true)
    try {
      await saveWallet(next)
    } catch {
      setBusy(false)
      return setError(tr('Couldn’t save. Try again.'))
    }
    onClose()
    showToast({ message, undo: wallet ? () => saveWallet(wallet) : () => saveWallet({ ...next, archived: true }) })
  }

  /**
   * Match my balance: saves the difference between what the student typed and Baon's balance, with Undo.
   * `sure`: the student confirmed that more than a year's worth of interest really was all interest.
   */
  async function match(sure = false) {
    if (!wallet) return
    if (real === null) return setError(tr('Enter how much is in it now.'))
    const diff = real - balance
    if (diff === 0) return setError(tr('That’s already the balance in Baon.'))
    if (diff > 0 && reason === 'interest' && !sure && tooMuchInterest(diff, real, wallet.interestRate)) return setTooMuch(true)
    const tx: Transaction = {
      id: crypto.randomUUID(), kind: diff > 0 ? 'adjust-up' : 'adjust-down', amountCentavos: Math.abs(diff), walletId: wallet.id, occurredAt: new Date().toISOString(),
      ...(diff > 0 && reason === 'interest' ? { reason: 'interest' as const } : {}),
    }
    setBusy(true)
    try {
      await addTransaction(tx)
    } catch {
      setBusy(false)
      return setError(tr('Couldn’t save. Try again.'))
    }
    onClose()
    showToast({ message: tr('{0} updated · {1}', wallet.name, `${diff > 0 ? '+' : '−'}${formatPeso(Math.abs(diff))}`), undo: () => removeTransaction(tx.id) })
  }

  /** Validates the form, then adds or renames (or matches the balance). `confirmed`: the student said a second account at the same bank is real. */
  function save(e?: FormEvent, confirmed = false) {
    e?.preventDefault()
    if (matching) return match()
    setError('')
    setTwin(null)
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean) return setNameError(tr('Name it after your bank or e-wallet, e.g. BPI.'))
    if (clean.length > 40) return setNameError(tr('Keep the name under 40 letters.'))
    const others = wallets.filter((w) => !w.archived && w.id !== wallet?.id)
    if (others.some((w) => sameName(w.name, clean))) return setNameError(tr('You already have a wallet with that name.'))
    // Same bank under another name ("MariBank Savings" next to "MariBank"): usually a mistake, sometimes a real second account.
    const sibling = !wallet || !sameName(clean, wallet.name) ? others.find((w) => sameBrand(w.name, clean)) : undefined
    if (sibling && !confirmed) return setTwin(sibling)
    const centavos = opening.trim() === '' ? 0 : parsePeso(opening)
    if (centavos === null) return setError(tr('Enter how much is in it now (or leave it empty for ₱0).'))
    if (rate && rate > MAX_RATE) return setError(tr('Interest is a yearly rate up to {0}%. Check your bank app.', MAX_RATE))
    const interestRate = canRate ? rate : undefined
    if (wallet) return store({ ...wallet, name: clean, color, interestRate }, clean !== wallet.name ? tr('Renamed to {0}', clean) : tr('{0} saved', clean))
    return store({ id: crypto.randomUUID(), name: clean, type, openingCentavos: centavos, ...(color ? { color } : {}), ...(interestRate ? { interestRate } : {}), archived: false }, tr('Added {0} · {1}', clean, formatPeso(centavos)))
  }

  const swatch = 'grid size-11 place-items-center rounded-full ring-offset-2 ring-offset-card aria-checked:ring-3 aria-checked:ring-ink'

  return (
    <Modal title={wallet ? tr('Edit {0}', wallet.name) : tr('Add a wallet')} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <WalletCard big wallet={{ id: wallet?.id ?? 'new', name, type, color, interestRate: canRate ? rate : undefined }} amount={wallet ? balance : parsePeso(opening) ?? 0} interest={wallet ? interestEarned(transactions, wallet.id) : 0} />
        {!matching && (
          <div className="mt-4 mb-4 space-y-4">
            <div>
              <label className={label}>
                {tr('Name')}<input value={name} maxLength={40} aria-invalid={!!nameError} onChange={(e) => { setName(e.target.value); setError(''); setNameError(''); setTwin(null) }} placeholder={tr('e.g. BPI, SeaBank, GoTyme')} className={`${field} placeholder:text-muted/60`} />
              </label>
              <ErrorLine text={nameError} />
            </div>
            {!wallet && (
              <div>
                <Segmented options={[['spending', tr('Spending')], ['savings', tr('Savings')]] as const} value={type} onChange={setPickedType} label={tr('Do you spend from it?')} />
                <p className="mt-1.5 text-sm font-semibold text-muted">
                  {type === 'savings' ? tr('Your ipon: not counted as spendable. Put money in or take it out with Add → Move.') : tr('Counted in what you can spend today.')}</p>
              </div>
            )}
            {!wallet && <PesoInput text={tr('How much is in it now?')} value={opening} onChange={(v) => { setOpening(v); setError('') }} />}
            {canRate && (
              <label className={label}>
                {tr('Interest rate a year')} <span className="font-semibold">{tr('(optional)')}</span>
                <span className={`${field} flex items-center gap-1`}>
                  <input inputMode="decimal" autoComplete="off" placeholder={tr('e.g. 3.75')} value={rateText}
                    onChange={(e) => { if (/^\d{0,2}(\.\d{0,2})?$/.test(e.target.value)) { setRateText(e.target.value); setError('') } }}
                    className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted/60" />
                  <span className="text-muted" aria-hidden="true">%</span>
                </span>
                <span className="mt-1.5 block text-sm font-semibold">
                  {rate
                    ? tr('≈ {0} a day · {1} a month after the 20% tax. A simple estimate: your bank may pay more or less because of balance limits, promos or how often it adds interest. The balance changes only when you match it.', formatPeso(estimate.day), formatPeso(estimate.month))
                    : tr('Use the rate for your balance, from your bank’s app. Leave it empty if it pays none.')}</span>
              </label>
            )}
            <fieldset>
              <legend className={label}>{tr('Card color')}</legend>
              <div role="radiogroup" aria-label={tr('Card color')} className="mt-1.5 flex flex-wrap gap-2">
                <button type="button" role="radio" aria-checked={!color} aria-label={tr('Auto: brand color')} onClick={() => setColor(undefined)}
                  className={`${swatch} text-[11px] font-black`} style={{ background: walletStyle({ id: wallet?.id ?? 'new', name, type }).color, color: walletStyle({ id: wallet?.id ?? 'new', name, type }).text }}>
                  {tr('Auto')}</button>
                {CARD_COLORS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={color === c} aria-label={COLOR_NAMES[c]} onClick={() => setColor(c)} className={swatch} style={{ background: c }} />
                ))}
              </div>
            </fieldset>
          </div>
        )}
        {wallet && (
          <div className="mt-4 rounded-2xl bg-page p-4 font-semibold text-muted">
            <p>
              {tr('Balance in Baon:')} <strong className="font-black text-ink">{formatPeso(balance)}</strong>
              {wallet.type === 'savings' ? tr(' · Not counted as spendable') : ''}
            </p>
            {canMatch && !matching && (
              <button type="button" onClick={() => { setMatching(true); setError('') }} className="mt-1 min-h-11 font-extrabold text-blue hover:underline">
                {tr('Doesn’t match your app? Match my balance')}</button>
            )}
          </div>
        )}
        {matching && wallet && (
          <div className="mt-4">
            <PesoInput text={tr('How much is in {0} now?', wallet.name)} value={actual} onChange={(v) => { setActual(v); setError(''); setTooMuch(false) }} placeholder={centavosToText(Math.max(0, balance))} />
            {higher && (
              <div className="mt-3">
                <Segmented options={[['interest', tr('Interest')], ['unlogged', tr('Not logged')]] as const} value={reason} onChange={(r) => { setReason(r); setTooMuch(false) }} label={tr('Why is it higher?')} />
                <p className="mt-1.5 text-sm font-semibold text-muted">
                  {reason === 'interest' ? tr('Counts toward the interest this wallet earned this year.') : tr('Money that came in but wasn’t added to Baon.')}</p>
              </div>
            )}
            <p className="mt-2 text-sm font-semibold text-muted">{tr('Like bank interest, a fee, or something you didn’t log. Baon saves the difference as one entry, not as spending or money in.')}</p>
          </div>
        )}
        <ErrorLine text={error} />
        {tooMuch && !error && wallet && (
          <div ref={reveal} role="alert" className="mt-4 rounded-2xl bg-page p-4 text-center">
            <p className="font-semibold">{tr('That’s more interest than {0} earns in a whole year. Was some of it money that wasn’t logged?', formatPeso(real ?? 0))}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => { setReason('unlogged'); setTooMuch(false) }} className="min-h-12 flex-1 rounded-full bg-pebble px-4 font-extrabold hover:bg-pebble-2">{tr('Some wasn’t logged')}</button>
              <button type="button" onClick={() => match(true)} disabled={busy} className="min-h-12 flex-1 rounded-full bg-blue px-4 font-extrabold text-white disabled:opacity-60">{tr('It was all interest')}</button>
            </div>
          </div>
        )}
        {twin && !error && (
          <div ref={reveal} role="alert" className="mt-4 rounded-2xl bg-page p-4 text-center">
            <p className="font-semibold">{tr('You already have {0} ({1}). Is this a different account?', twin.name, formatPeso(all.get(twin.id) ?? 0))}</p>
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setTwin(null)} className="min-h-12 flex-1 rounded-full bg-pebble px-4 font-extrabold hover:bg-pebble-2">{tr('Cancel')}</button>
              <button type="button" onClick={() => save(undefined, true)} disabled={busy} className="min-h-12 flex-1 rounded-full bg-blue px-4 font-extrabold text-white disabled:opacity-60">
                {wallet ? tr('Save anyway') : tr('Add anyway')}</button>
            </div>
          </div>
        )}
        <div className="mt-5 flex gap-2.5">
          {matching && (
            <button type="button" onClick={() => { setMatching(false); setActual(''); setError('') }} className="min-h-13 rounded-full bg-pebble px-5 font-extrabold hover:bg-pebble-2">
              {tr('Back')}</button>
          )}
          {removable && !matching && (
            <button
              type="button"
              disabled={busy || balance !== 0}
              onClick={() => store({ ...wallet, archived: true }, tr('Removed {0}', wallet.name))}
              aria-label={tr('Remove {0}', wallet.name)}
              title={balance !== 0 ? tr('Move its money out first') : undefined}
              className="grid min-h-13 place-items-center rounded-full bg-pebble px-4 hover:bg-pebble-2 disabled:opacity-40"
            >
              <Icon name="trash" className="size-5" />
            </button>
          )}
          <button type="submit" disabled={busy} className={mainButton}>{matching ? tr('Update balance') : wallet ? tr('Save') : tr('Add wallet')}</button>
        </div>
        {removable && !matching && balance !== 0 && <p className="mt-3 text-sm font-semibold text-muted">{tr('To remove it, move its money to another wallet first.')}</p>}
      </form>
    </Modal>
  )
}
