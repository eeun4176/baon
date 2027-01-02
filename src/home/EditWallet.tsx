/*
 * EditWallet.tsx · The Edit wallet pop-up (opened from Me, or the pencil on Home's wallets), on one page: the card beside its colors, the name, Spending or
 * Savings, the real balance and the interest, and removing it. Changing the real balance is "Match my balance": the
 * difference becomes one entry, and when it went up the student says if it was interest or money never logged.
 * One Save stores the wallet and that entry together, and one Undo takes both back.
 */
import { useRef, useState, type FormEvent } from 'react'
import { centavosToText } from '../add/keypad.ts'
import { balanceFix, balances, tooMuchInterest, typeLock, type Wallet } from '../ledger/ledger.ts'
import { formatPeso, parsePeso } from '../ledger/money.ts'
import { AmountField, Hint, QuietButton, SaveButtons, TextField } from '../plan/PlanFields.tsx'
import { useSave } from '../plan/useSave.ts'
import { useSession } from '../session.ts'
import { sameName } from '../ui/brand.ts'
import { Icon, Segmented } from '../ui/kit.tsx'
import { HANGS, Sheet, SheetClose } from '../ui/Sheet.tsx'
import { CardTile } from './CardTile.tsx'
import { Ask, CardColors, RateBox } from './WalletFields.tsx'
import { cleanName, sameBank, walletProblem } from './walletForm.ts'
import { isHidden, MASK } from './walletPrefs.ts'
import { tr } from '../i18n/i18n.ts'

const TYPES = [
  { id: 'spending', name: tr('Spending'), text: tr('In your budget'), icon: 'wallet' },
  { id: 'savings', name: tr('Savings'), text: tr('Kept apart'), icon: 'piggy-bank' },
] as const
const REASONS = [['interest', tr('Interest')], ['unlogged', tr('Not logged')]] as const

/** Scrolls a part that just appeared into view: on a small phone it would stay below the fold. */
const reveal = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** The pop-up. `fromHome`: balances hidden on Home stay hidden here (Me always shows them). */
export function EditWallet({ wallet, onClose, fromHome = false }: { wallet: Wallet; onClose: () => void; fromHome?: boolean }) {
  const { wallets, transactions, walletPrefs, saveWallet, addTransaction, removeTransaction } = useSession()
  const dialog = useRef<HTMLDialogElement>(null)
  const all = balances(wallets, transactions)
  const [balance] = useState(() => all.get(wallet.id) ?? 0)
  const masked = (id: string) => fromHome && isHidden(walletPrefs, id)
  const startText = balance < 0 || masked(wallet.id) ? '' : centavosToText(balance) // below ₱0 can't be typed, and a hidden one isn't shown: the box starts empty
  const [name, setName] = useState(wallet.name)
  const [type, setType] = useState(wallet.type)
  const [color, setColor] = useState(wallet.color)
  const [rateText, setRateText] = useState(wallet.interestRate ? String(wallet.interestRate) : '')
  const [realText, setRealText] = useState(startText)
  const [reason, setReason] = useState<'interest' | 'unlogged'>(wallet.type === 'savings' ? 'interest' : 'unlogged')
  const [ask, setAsk] = useState<'interest' | Wallet | null>(null) // a question before saving: too much interest, or another wallet at the same bank
  const { busy, error, setError, save } = useSave(onClose)

  const isCash = wallet.id === 'cash' // no interest, and money missing there is spending to log
  const lock = typeLock(wallet, transactions)
  const clean = cleanName(name)
  const interestRate = Number(rateText) || undefined
  const real = realText === startText ? balance : parsePeso(realText)
  const next: Wallet = { ...wallet, name: clean, type, color, interestRate }

  /** Clears old messages. */
  function clear() {
    setError('')
    setAsk(null)
  }

  /** Checks everything, then saves the wallet and the balance entry together. `sure`: the questions already answered. */
  function submit(sure: { twin?: boolean; interest?: boolean } = {}) {
    clear()
    const others = wallets.filter((w) => !w.archived && w.id !== wallet.id)
    const problem = walletProblem(clean, interestRate, others)
    if (problem) return setError(problem)
    if (real === null) return setError(tr('Enter how much is in it now.'))
    const twin = sameName(clean, wallet.name) ? undefined : sameBank(clean, others)
    if (twin && !sure.twin) return setAsk(twin)
    const fix = balanceFix({ wallet, balance, real, reason })
    if (fix?.reason === 'interest' && !sure.interest && tooMuchInterest(fix.amountCentavos, real, interestRate)) return setAsk('interest')
    const changed = clean !== wallet.name || type !== wallet.type || color !== wallet.color || interestRate !== wallet.interestRate
    if (!changed && !fix) return onClose()
    return save(
      async () => {
        if (changed) await saveWallet(next)
        try {
          if (fix) await addTransaction(fix)
        } catch (failed) {
          if (changed) await saveWallet(wallet)
          throw failed
        }
      },
      fix ? tr('{0} updated · {1}', clean, `${real > balance ? '+' : '−'}${formatPeso(fix.amountCentavos)}`) : clean !== wallet.name ? tr('Renamed to {0}', clean) : tr('{0} saved', clean),
      async () => {
        if (fix) await removeTransaction(fix.id)
        if (changed) await saveWallet(wallet)
      },
    )
  }

  return (
    <Sheet ref={dialog} label={tr('Edit {0}', wallet.name)} onClose={onClose} className={`${HANGS} sm:max-w-[31.25rem] sm:gap-[1.125rem] sm:px-[1.625rem] sm:pt-6 sm:pb-[1.625rem]`}>
      <div className="flex shrink-0 items-center gap-3">
        <h2 className="min-w-0 flex-1 truncate text-xl leading-tight font-black tracking-[-0.02em] sm:text-[1.375rem]">{isCash ? tr('Cash') : tr('Edit wallet')}</h2>
        <SheetClose onClose={onClose} />
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); submit() }} noValidate className="flex min-h-0 flex-col">
        {/* Negative margins: room for the focus rings and the card's shadow, which scrolling would cut off. */}
        <div className="-mx-4 flex min-h-20 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-3 pb-3 [scrollbar-width:none] *:shrink-0 sm:-mx-[1.625rem] sm:-mt-3 sm:gap-[1.125rem] sm:px-[1.625rem]">
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="w-[min(12.5rem,52%)] shrink-0"><CardTile wallet={{ ...next, name: clean || wallet.name }} amount={masked(wallet.id) && (real === null || realText === startText) ? MASK : formatPeso(real ?? balance)} note={type === 'savings' ? tr('Savings') : tr('Spendable')} /></div>
            <div className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-2.5">
              <span aria-hidden="true" className="text-[0.8125rem] font-extrabold text-muted">{tr('Card color')}</span>
              <CardColors wallet={{ id: wallet.id, name: clean, type }} color={color} onPick={setColor} className="max-w-[8.25rem] grid-cols-3 gap-2 sm:max-w-none sm:grid-cols-5" />
            </div>
          </div>
          <TextField label={tr('Name')} value={name} maxLength={40} placeholder={tr('e.g. BPI')} onChange={(v) => { setName(v); clear() }} />
          <div className="flex flex-col gap-1.5">
            <div role="group" aria-label={tr('What is it for?')} className="grid grid-cols-2 gap-2.5">
              {TYPES.map((t) => (
                <button key={t.id} type="button" aria-pressed={type === t.id} disabled={!!lock && type !== t.id} onClick={() => setType(t.id)}
                  className={`flex min-w-0 items-center gap-2.5 rounded-[1.25rem] bg-page px-3 py-[0.6875rem] text-left disabled:opacity-50 max-[21.25rem]:flex-col max-[21.25rem]:items-start max-[21.25rem]:gap-1.5 sm:gap-3 sm:px-3.5 sm:py-3 ${type === t.id ? 'inset-ring-[2.5px] inset-ring-blue' : ''}`}>
                  <Icon name={t.icon} className={`size-5.5 shrink-0 ${type === t.id ? 'text-blue' : 'text-muted'}`} />
                  <span className="flex min-w-0 flex-col gap-px text-[0.9375rem] leading-tight font-black">{t.name}<small className="text-[0.78125rem] leading-snug font-bold text-muted">{t.text}</small></span>
                </button>
              ))}
            </div>
            {lock && <Hint>{lock}</Hint>}
          </div>
          <div className="flex gap-2.5 sm:gap-3">
            <AmountField label={tr('Real balance')} value={realText} placeholder={masked(wallet.id) ? '••••' : undefined} disabled={isCash} onChange={(v) => { setRealText(v); clear() }} />
            {!isCash && (
              <label className="flex w-[38%] shrink-0 flex-col gap-[0.4375rem] text-[0.8125rem] font-extrabold text-muted">{tr('Interest a year')}
                <RateBox value={rateText} onChange={(v) => { setRateText(v); clear() }} className="h-12 sm:h-[3.375rem]" /></label>
            )}
          </div>
          <div aria-live="polite" className="-mt-2">
            <Hint>
              {isCash ? tr('To change it, log what you spent or got.') : real === null || real === balance ? tr('Same as in Baon.') : (
                <><b className={`font-black ${real > balance ? 'text-trend-down' : 'text-trend-up'}`}>{real > balance ? tr('{0} more', formatPeso(real - balance)) : tr('{0} less', formatPeso(balance - real))}</b>{' '}
                  {real > balance ? tr('than in Baon. Saving matches it.') : tr('than in Baon. Saving matches it, not as spending.')}</>
              )}
            </Hint>
          </div>
          {real !== null && real > balance && (
            <div ref={reveal} className="flex flex-col gap-1.5">
              <Segmented options={REASONS} value={reason} onChange={(r) => { setReason(r); clear() }} label={tr('Why is it higher?')} />
              <Hint>{reason === 'interest' ? tr('Counts toward the interest this wallet earned this year.') : tr('Money that came in but wasn’t added to Baon.')}</Hint>
            </div>
          )}
        </div>
        <div className="shrink-0 pt-2.5">
          {ask === 'interest' ? (
            <Ask text={tr('That’s more interest than {0} earns in a whole year. Was some of it money that wasn’t logged?', formatPeso(real ?? 0))} no={tr('Yes, some was')} yes={tr('No, all interest')}
              onNo={() => { clear(); setReason('unlogged') }} onYes={() => submit({ twin: true, interest: true })} busy={busy} />
          ) : ask ? (
            <Ask text={tr('You already have {0} ({1}). Is this a different account?', ask.name, masked(ask.id) ? MASK : formatPeso(all.get(ask.id) ?? 0))} no={tr('Cancel')} yes={tr('Save anyway')} onNo={clear} onYes={() => submit({ twin: true })} busy={busy} />
          ) : (
            <SaveButtons text={real !== null && real !== balance ? tr('Match and save') : tr('Save')} ready={!!clean} busy={busy} error={error}>
              {!isCash && wallet.id !== 'savings' && (
                <span className="flex flex-col items-center">
                  <QuietButton danger disabled={busy || balance !== 0} text={tr('Remove wallet')}
                    onClick={() => save(() => saveWallet({ ...wallet, archived: true }), tr('Removed {0}', wallet.name), () => saveWallet(wallet))} />
                  {balance !== 0 && <Hint>{tr('To remove it, move its money out first.')}</Hint>}
                </span>
              )}
            </SaveButtons>
          )}
        </div>
      </form>
    </Sheet>
  )
}
