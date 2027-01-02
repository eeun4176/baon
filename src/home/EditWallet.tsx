/*
 * EditWallet.tsx · The Edit wallet pop-up (opened from Me, or the pencil on Home's wallets), laid out like Add entry: its card,
 * the name and interest, Spending or Savings, and removing it. The card's balance is the real one: typing another is "Match
 * my balance". The difference becomes one entry, and when it went up the student says if it was interest or money never
 * logged. One Save stores the wallet and that entry together, and one Undo takes both back.
 */
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { EntryForm, EntrySheet } from '../add/EntryForm.tsx'
import { centavosToText } from '../add/keypad.ts'
import { useAmount } from '../add/useAmount.ts'
import { useCalculator } from '../add/useCalculator.ts'
import { balanceFix, balances, tooMuchInterest, typeLock, type Wallet } from '../ledger/ledger.ts'
import { formatPeso, MAX_CENTAVOS } from '../ledger/money.ts'
import { Hint, TextField } from '../plan/PlanFields.tsx'
import { useSave } from '../plan/useSave.ts'
import { useSession } from '../session.ts'
import { detectBrand, sameBrand, sameName, walletGroup } from '../ui/brand.ts'
import { Icon } from '../ui/kit.tsx'
import { LiveCard } from './LiveCard.tsx'
import { TypePicker } from './TypePicker.tsx'
import { Ask, NameAndRate } from './WalletFields.tsx'
import { cleanName, sameBank, walletProblem } from './walletForm.ts'
import { isHidden, MASK } from './walletPrefs.ts'
import { kindOf, placeOf } from './walletText.ts'
import { tr } from '../i18n/i18n.ts'

/** What was already answered on the way to saving. */
interface Sure {
  twin?: boolean // another wallet at the same bank is fine
  reason?: 'interest' | 'unlogged' // why the balance went up
  interest?: boolean // that much interest is right
}

/** The pop-up. `fromHome`: balances hidden on Home stay hidden here (Me always shows them). */
export function EditWallet({ wallet, onClose, fromHome = false }: { wallet: Wallet; onClose: () => void; fromHome?: boolean }) {
  const { wallets, transactions, walletPrefs, saveWallet, addTransaction, removeTransaction } = useSession()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const isCash = wallet.id === 'cash' // no interest, and money missing there is spending to log
  const all = balances(wallets, transactions)
  const [balance] = useState(() => all.get(wallet.id) ?? 0)
  const masked = (id: string) => fromHome && isHidden(walletPrefs, id)
  const [startText] = useState(() => (isCash || balance < 0 || balance > MAX_CENTAVOS || masked(wallet.id) ? '' : centavosToText(balance))) // empty: it can't be typed, or is hidden
  const [name, setName] = useState(wallet.name)
  const [type, setType] = useState(wallet.type)
  const [rateText, setRateText] = useState(wallet.interestRate ? String(wallet.interestRate) : '')
  const [ask, setAsk] = useState<'reason' | 'interest' | 'remove' | Wallet | null>(null) // a question in place of Save; a wallet: another one at the same bank
  const calculator = useCalculator(false)
  const { busy, error, setError, save } = useSave(onClose)
  const amount = useAmount({ dialog, start: startText, typing: !isCash, replaces: true, onEdit: clear, onEnter: () => { if (!ask) dialog.current?.querySelector('form')?.requestSubmit() } })

  const clean = cleanName(name)
  const interestRate = Number(rateText) || undefined
  const untouched = amount.text === startText
  // "0." is only the "." key: counting it as ₱0 would show a hidden balance
  const real = untouched ? balance : amount.broken || /^(0\.)?$/.test(amount.text) ? null : Math.round(amount.value * 100)
  const diff = real === null ? 0 : real - balance
  // Renamed to another bank or e-wallet Baon knows: the name decides again. To a name it doesn't know: it stays where it was.
  const listed = walletGroup(wallet)
  const group = detectBrand(clean) ? (sameBrand(clean, wallet.name) ? wallet.group : undefined) : listed === 'banks' || listed === 'ewallets' ? listed : undefined
  const next: Wallet = { ...wallet, name: clean, type, interestRate, group }

  /** Clears old messages and questions. */
  function clear() {
    setError('')
    setAsk(null)
  }

  /** Back to the card, with the keys on phones. */
  function editBalance() {
    clear()
    calculator.showPad()
  }

  /** Checks everything, then saves the wallet and the balance entry together. */
  function submit(sure: Sure = {}) {
    clear()
    const others = wallets.filter((w) => !w.archived && w.id !== wallet.id)
    const problem = walletProblem(clean, interestRate, others)
    if (problem) {
      if (calculator.pad) calculator.togglePad() // phones: the keys would cover the box to fix
      return setError(problem)
    }
    if (real === null) return setError(tr('Enter how much is in it now.'))
    const twin = sameName(clean, wallet.name) ? undefined : sameBank(clean, others)
    if (twin && !sure.twin) return setAsk(twin)
    if (diff > 0 && !sure.reason) return setAsk('reason')
    const fix = balanceFix({ wallet, balance, real, reason: sure.reason ?? 'unlogged' })
    if (fix?.reason === 'interest' && !sure.interest && tooMuchInterest(fix.amountCentavos, real, interestRate)) return setAsk('interest')
    const changed = clean !== wallet.name || type !== wallet.type || interestRate !== wallet.interestRate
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
      fix ? tr('{0} updated · {1}', clean, `${diff > 0 ? '+' : '−'}${formatPeso(fix.amountCentavos)}`) : clean !== wallet.name ? tr('Renamed to {0}', clean) : tr('{0} saved', clean),
      async () => {
        if (fix) await removeTransaction(fix.id)
        if (changed) await saveWallet(wallet)
      },
    )
  }

  /** Removes the wallet; its past entries stay. */
  const remove = () => save(() => saveWallet({ ...wallet, archived: true }), tr('Removed {0}', wallet.name), () => saveWallet(wallet))

  /** Closes this and opens Move, from this wallet. */
  function moveOut() {
    onClose()
    navigate({ search: `?add=1&mode=transfer&from=${wallet.id}` }, { state: { modal: true } })
  }

  const hidden = masked(wallet.id) && untouched
  const digits = hidden ? MASK.replace(/^₱\s*/, '') : untouched ? formatPeso(Math.abs(balance)).slice(1) : amount.shown
  const negative = untouched ? !hidden && balance < 0 : amount.value < 0
  const place = placeOf({ ...next, name: clean || wallet.name })

  const question = ask === 'reason' ? (
    <Ask title={tr('{0} more than in Baon', formatPeso(diff))} text={tr('Is it interest, or money you didn’t log?')} no={tr('Not logged')} yes={tr('Interest')}
      onNo={() => submit({ twin: true, reason: 'unlogged' })} onYes={() => submit({ twin: true, reason: 'interest' })} busy={busy} />
  ) : ask === 'interest' ? (
    <Ask text={tr('That’s more interest than {0} earns in a whole year. Was some of it money that wasn’t logged?', formatPeso(real ?? 0))} no={tr('Yes, some was')} yes={tr('No, all interest')}
      onNo={() => submit({ twin: true, reason: 'unlogged' })} onYes={() => submit({ twin: true, reason: 'interest', interest: true })} busy={busy} />
  ) : ask === 'remove' ? (
    balance > 0 ? <Ask title={tr('Move its money out first')} text={tr('A wallet with money in it can’t be removed.')} no={tr('Keep it')} yes={tr('Move money')} onNo={clear} onYes={moveOut} busy={busy} />
      : balance < 0 ? <Ask title={tr('Fix its balance first')} text={tr('A wallet below ₱0 can’t be removed.')} no={tr('Keep it')} yes={tr('Change balance')} onNo={clear} onYes={editBalance} busy={busy} />
        : <Ask danger title={tr('Remove {0}?', wallet.name)} text={tr('Past entries stay in History.')} no={tr('Keep it')} yes={tr('Remove')} onNo={clear} onYes={remove} busy={busy} />
  ) : ask ? (
    <Ask text={tr('You already have {0} ({1}). Is this a different account?', ask.name, masked(ask.id) ? MASK : formatPeso(all.get(ask.id) ?? 0))} no={tr('Cancel')} yes={tr('Save anyway')} onNo={clear} onYes={() => submit({ twin: true })} busy={busy} />
  ) : null

  return (
    <EntrySheet dialog={dialog} label={tr('Edit {0}', wallet.name)} top={tr('Edit {0}', wallet.name)} onClose={onClose} calculator={isCash ? undefined : calculator}>
      <EntryForm {...{ amount, busy, error, setError }} calculator={isCash ? { ...calculator, open: false, pad: false } : calculator} ask={question} onSubmit={() => submit()}
        action={diff ? tr('Match and save') : tr('Save')} ready={!!clean && real !== null}
        card={
          <div className="shrink-0 pt-3.5 pb-3 sm:pt-[1.125rem] sm:pb-5">
            <LiveCard wallet={next} name={clean || wallet.name} kind={isCash ? place : [place, kindOf(next)].filter(Boolean).join(' · ')} digits={digits} negative={negative}
              top={amount.sum || (isCash ? tr('Balance') : tr('Real balance'))} wrong={!!amount.broken} marked={!!diff && !hidden}
              bottom={isCash ? tr('Spendable') : hidden ? tr('Hidden. Type to change it') : real === null ? '' : !diff ? tr('Same as in Baon') : diff > 0 ? tr('{0} more than in Baon', formatPeso(diff)) : tr('{0} less than in Baon', formatPeso(-diff))}
              spoken={`${isCash ? tr('Balance') : tr('Real balance')}: ${amount.broken || `${negative ? '−' : ''}₱${digits}`}`}
              onTap={isCash ? undefined : editBalance} className="w-[min(300px,46dvh)]" />
          </div>
        }
        beside={!isCash && wallet.id !== 'savings' && (
          <button type="button" disabled={busy} onClick={() => { clear(); setAsk('remove') }} aria-label={tr('Remove wallet')} title={tr('Remove wallet')}
            className="grid size-13 shrink-0 place-items-center rounded-full bg-page text-trend-up hover:bg-trend-up/10 sm:size-[3.625rem]">
            <Icon name="trash" className="size-[1.3125rem]" />
          </button>
        )}>
        {isCash ? (
          <>
            <TextField label={tr('Name')} value={name} maxLength={40} onChange={(v) => { setName(v); clear() }} />
            <Hint>{tr('To change the balance, log what you spent or got.')}</Hint>
          </>
        ) : (
          <>
            <NameAndRate name={name} onName={(v) => { setName(v); clear() }} rate={rateText} onRate={(v) => { setRateText(v); clear() }} />
            <TypePicker value={type} onChange={(t) => { setType(t); clear() }} lock={typeLock(wallet, transactions)} />
          </>
        )}
      </EntryForm>
    </EntrySheet>
  )
}
