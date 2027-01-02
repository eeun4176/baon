/*
 * AddWallet.tsx · The Add wallet pop-up (Home and Me), in 3 steps: what it's for (Spending or Savings), how much is in it
 * (the calculator of Add entry), and its name, interest and color beside a live card. Going back keeps everything.
 * Enter goes on, and saves on the last step. The new wallet goes to its group by its name (ui/brand.ts); for a name Baon
 * doesn't know, the student says if it's a bank or an e-wallet.
 */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { AmountPanel } from '../add/AmountDisplay.tsx'
import { Calculator } from '../add/Calculator.tsx'
import { isTouch, useAmount } from '../add/useAmount.ts'
import { type Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSave } from '../plan/useSave.ts'
import { useSession } from '../session.ts'
import { useWalletMoney } from '../add/useWalletMoney.ts'
import { detectBrand, sameName, walletGroup } from '../ui/brand.ts'
import { capsuleStyle } from '../ui/capsule.ts'
import { Icon } from '../ui/kit.tsx'
import { CENTERED, Sheet, SheetClose } from '../ui/Sheet.tsx'
import { cardPaint } from '../ui/walletLook.ts'
import { CardTile } from './CardTile.tsx'
import { Ask, CardColors, RateBox } from './WalletFields.tsx'
import { walletIcon } from './walletParts.ts'
import { cleanName, sameBank, walletProblem } from './walletForm.ts'
import { SavingsArt, SpendingArt } from './WalletTypeArt.tsx'
import { tr } from '../i18n/i18n.ts'

const QUESTIONS = [tr('What is it for?'), tr('How much is in it?'), tr('Name your wallet')]
const TYPES = [
  { type: 'spending', name: tr('Spending'), text: tr('In your budget'), art: <SpendingArt />, wash: { '--wash': 'color-mix(in srgb, var(--color-blue) 26%, transparent)' } as CSSProperties },
  { type: 'savings', name: tr('Savings'), text: tr('Kept apart'), art: <SavingsArt />, wash: capsuleStyle('shopping') },
] as const
// Quick names; from "Add a bank" or "Add an e-wallet", only that kind.
const PICKS = { all: ['GCash', 'Maya', 'BPI', 'GoTyme', 'SeaBank'], banks: ['BPI', 'BDO', 'GoTyme', 'SeaBank'], ewallets: ['GCash', 'Maya', 'ShopeePay'] }
const KINDS = [['banks', tr('a bank')], ['ewallets', tr('an e-wallet')]] as const
const chip = (on: boolean) => `h-[2.375rem] shrink-0 rounded-full px-3.5 text-sm font-extrabold ${on ? 'bg-blue-tint text-blue' : 'bg-page hover:bg-pebble'}`
const mainButton = 'min-h-14 w-full rounded-full bg-blue px-4 text-[1.0625rem] font-black text-white disabled:opacity-40 aria-disabled:opacity-40'

/** The pop-up. `startGroup`: opened from "Add a bank" or "Add an e-wallet". */
export function AddWallet({ startGroup, onClose }: { startGroup?: Wallet['group']; onClose: () => void }) {
  const { wallets, walletPrefs, saveWallet, saveWalletPrefs } = useSession()
  const { balanceOf } = useWalletMoney()
  const dialog = useRef<HTMLDialogElement>(null)
  const nameBox = useRef<HTMLInputElement>(null)
  const [id] = useState(() => crypto.randomUUID()) // the same one on a second try, so it's never added twice
  const [step, setStep] = useState(1)
  const [goingBack, setGoingBack] = useState(false)
  const [type, setType] = useState<Wallet['type'] | null>(null)
  const [calculator, setCalculator] = useState(isTouch)
  const [name, setName] = useState('')
  const [group, setGroup] = useState(startGroup)
  const [rateText, setRateText] = useState('')
  const [color, setColor] = useState<string>() // undefined = Auto
  const [twin, setTwin] = useState<Wallet>() // one at the same bank, waiting for "Add anyway"
  const { busy, error, setError, save } = useSave(onClose)
  const amount = useAmount({ dialog, typing: step === 2, onEdit: () => setError(''), onEnter: next })

  const clean = cleanName(name)
  const known = !!detectBrand(clean)
  const wallet: Wallet = {
    id, name: clean, type: type ?? 'spending', openingCentavos: amount.broken ? 0 : Math.round(amount.value * 100), archived: false,
    ...(color ? { color } : {}), ...(Number(rateText) ? { interestRate: Number(rateText) } : {}), ...(!known && group ? { group } : {}),
  }

  // Each step starts on the window itself, so typing an amount works; the last one in the name, unless that opens an on-screen keyboard over the card.
  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    const typeName = step === 3 && window.matchMedia('(min-width: 640px) and (pointer: fine)').matches
    ;(typeName ? nameBox.current : dialog.current)?.focus({ preventScroll: true })
  }, [step])

  /** Shows a step; everything typed stays. */
  function go(to: number) {
    setGoingBack(to < step)
    setStep(to)
    clear()
  }

  /** Clears old messages. */
  function clear() {
    setError('')
    setTwin(undefined)
  }

  /** Enter or the main button: the next step, or save. */
  function next() {
    if (step === 1) return type ? go(2) : undefined
    if (step === 2) return amount.broken ? setError(amount.broken) : go(3)
    return add()
  }

  /** Checks the name and the rate, then saves. `sure`: a second account at the same bank is real. */
  function add(sure = false) {
    clear()
    const others = wallets.filter((w) => !w.archived)
    const problem = walletProblem(clean, wallet.interestRate, others)
    if (problem) return setError(problem)
    const same = sameBank(clean, others)
    if (same && !sure) return setTwin(same)
    const groupId = walletGroup(wallet)
    return save(
      async () => {
        await saveWallet(wallet)
        if (walletPrefs.folded.includes(groupId)) await saveWalletPrefs({ ...walletPrefs, folded: walletPrefs.folded.filter((f) => f !== groupId) }) // so it shows
      },
      tr('Added {0} · {1}', clean, formatPeso(wallet.openingCentavos)),
      () => saveWallet({ ...wallet, archived: true }), // a wallet is never erased, only put away
    )
  }

  return (
    <Sheet ref={dialog} label={tr('Add wallet')} onClose={onClose} className={`${CENTERED} sm:max-w-[31.25rem] sm:gap-[1.125rem] sm:px-[1.625rem] sm:pt-6 sm:pb-[1.625rem]`}>
      <header className="shrink-0">
        <div className="flex items-start gap-3">
          {step > 1 && (
            <button type="button" onClick={() => go(step - 1)} aria-label={tr('Back')} title={tr('Back')} className="grid size-11 shrink-0 place-items-center rounded-full bg-pebble hover:bg-pebble-2">
              <Icon name="chevron-left" className="size-5" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[0.8125rem] leading-[1.125rem] font-extrabold text-muted">{tr('Add wallet')}</p>
            <h2 aria-live="polite" className="mt-[0.1875rem] text-[1.375rem] leading-tight font-black tracking-[-0.025em] whitespace-nowrap max-[21.25rem]:text-[1.15625rem] sm:text-[1.5625rem]">{QUESTIONS[step - 1]}</h2>
          </div>
          <SheetClose onClose={onClose} />
        </div>
        <div role="progressbar" aria-label={tr('Add wallet')} aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-valuetext={tr('Step {0} of 3', step)} className="mt-4 grid grid-cols-3 gap-[6px]">
          {[1, 2, 3].map((n) => (
            <span key={n} className="h-[5px] overflow-hidden rounded-full bg-pebble-2"><span className={`block h-full origin-left rounded-full bg-blue transition-transform duration-400 ease-(--ease-soft) ${n <= step ? '' : 'scale-x-0'}`} /></span>
          ))}
        </div>
      </header>

      <div key={step} className={`flex min-h-0 animate-step flex-col ${goingBack ? '[--step-from:-1.75rem]' : ''}`}>
        {step === 1 && (
          <div role="group" aria-label={QUESTIONS[0]} className="grid grid-cols-2 gap-2.5 pt-5 pb-1 sm:gap-3 sm:pt-1 sm:pb-0">
            {TYPES.map((t) => (
              <button key={t.type} type="button" aria-pressed={type === t.type} onClick={() => { setType(t.type); go(2) }} style={t.wash}
                className={`flex min-w-0 flex-col items-start gap-3.5 rounded-3xl bg-page bg-linear-150 from-transparent from-35% to-(--wash) px-4 pt-4 pb-[0.9375rem] text-left transition-transform hover:-translate-y-0.5 active:scale-98 sm:gap-4 sm:rounded-[1.625rem] sm:px-5 sm:pt-5 sm:pb-[1.125rem] ${type === t.type ? 'ring-[3px] ring-blue' : ''}`}>
                <span className="-my-1 -ml-1.5 size-[4.5rem]">{t.art}</span>
                <span className="flex flex-col gap-0.5 text-lg leading-tight font-black tracking-[-0.015em] sm:text-xl">{t.name}<small className="text-[0.8125rem] leading-snug font-bold tracking-normal text-muted sm:text-sm">{t.text}</small></span>
              </button>
            ))}
          </div>
        )}

        {step === 2 && (
          <div className="flex min-h-0 flex-col">
            <AmountPanel amount={amount} calculator={calculator} onToggle={() => setCalculator(!calculator)} />
            <Calculator sum={amount.sum} wrong={!!amount.broken} hot={amount.hot} onPress={amount.press} className={`shrink-0 max-sm:mt-2 ${calculator ? 'sm:mt-[1.125rem] sm:flex' : 'sm:hidden'}`} />
            <div className="shrink-0 pt-4 sm:pt-[1.125rem]">
              {error && <p role="alert" className="mb-2.5 animate-rise rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
              <button type="button" onClick={next} aria-disabled={!!amount.broken} className={mainButton}>{amount.value || amount.broken ? tr('Next') : tr('Start at ₱0')}</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <>
            {/* Negative margins: room for the focus rings and the card's shadow, which scrolling would cut off. */}
            <div className="-mx-4 flex min-h-20 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-4 pb-3 [scrollbar-width:none] *:shrink-0 sm:-mx-[1.625rem] sm:-mt-3 sm:gap-[1.125rem] sm:px-[1.625rem] sm:pt-3">
              <div className="mx-auto w-[200px]"><CardTile wallet={{ ...wallet, name: clean || tr('Your wallet') }} amount={formatPeso(wallet.openingCentavos)} note={type === 'savings' ? tr('Savings') : tr('Spendable')} /></div>
              <div className="flex flex-col gap-2">
                <input ref={nameBox} data-typing aria-label={tr('Name')} value={name} maxLength={40} autoComplete="off" placeholder={tr('BPI, GCash, SeaBank')} onChange={(e) => { setName(e.target.value); clear() }}
                  className="h-[60px] w-full min-w-0 rounded-[1.25rem] bg-page px-4 text-[1.1875rem] font-black outline-none placeholder:text-muted focus:ring-[2.5px] focus:ring-blue" />
                {clean && !known ? (
                  <div role="group" aria-label={tr('What kind is it?')} className="flex h-20 items-start gap-2">
                    <span className="leading-[2.375rem] text-sm font-extrabold text-muted">{tr('It’s')}</span>
                    {KINDS.map(([kind, text]) => <button key={kind} type="button" aria-pressed={group === kind} onClick={() => setGroup(group === kind ? undefined : kind)} className={chip(group === kind)}>{text}</button>)}
                  </div>
                ) : (
                  <div role="group" aria-label={tr('Quick names')} className="grid min-h-20 grid-cols-5 gap-1.5 max-[21.25rem]:gap-0.5">
                    {PICKS[startGroup ?? 'all'].map((pick) => {
                      const look = { id: '', name: pick, type: wallet.type }, paint = cardPaint(look), on = sameName(pick, clean)
                      return (
                        <button key={pick} type="button" aria-pressed={on} onClick={() => { setName(pick); clear() }}
                          className={`flex min-w-0 flex-col items-center gap-1.5 rounded-[1.125rem] px-0.5 pt-2 pb-[0.4375rem] text-[0.8125rem] leading-tight font-extrabold whitespace-nowrap max-[21.25rem]:text-xs ${on ? 'bg-blue-tint text-blue' : 'text-muted hover:bg-page'}`}>
                          <span aria-hidden="true" className="grid size-[2.375rem] place-items-center rounded-[0.8125rem] sm:size-[2.875rem] sm:rounded-[0.9375rem]" style={{ background: paint.background, color: paint.text }}><Icon name={walletIcon(look)} className="size-5" /></span>
                          <span className="max-w-full truncate">{pick}</span>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
              <label className="flex items-center justify-between gap-3">
                <span className="text-[0.9375rem] font-black whitespace-nowrap">{tr('Interest a year')} <span className="text-[0.8125rem] font-bold text-muted">{tr('Optional')}</span></span>
                <RateBox value={rateText} onChange={(v) => { setRateText(v); clear() }} className="h-11.5 w-[7.25rem] shrink-0 max-[21.25rem]:w-24" />
              </label>
              <div className="flex flex-col gap-3">
                <span aria-hidden="true" className="text-[0.9375rem] font-black">{tr('Card color')}</span>
                <CardColors wallet={{ id, name: clean, type: wallet.type }} color={color} onPick={setColor} className="grid-cols-9 gap-1.5" />
              </div>
            </div>
            <div className="shrink-0 pt-2.5">
              {error && <p role="alert" className="mb-2.5 animate-rise rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
              {twin
                ? <Ask text={tr('You already have {0} ({1}). Is this a different account?', twin.name, balanceOf(twin))} no={tr('Cancel')} yes={tr('Add anyway')} onNo={clear} onYes={() => add(true)} busy={busy} />
                : <button type="button" onClick={next} disabled={busy || !clean} className={mainButton}>{tr('Add wallet')}</button>}
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
