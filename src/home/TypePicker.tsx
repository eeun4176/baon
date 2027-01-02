/*
 * TypePicker.tsx · "What is it for?" in Edit wallet: Spending or Savings, in a dropdown (ui/Listbox.tsx).
 */
import type { Wallet } from '../ledger/ledger.ts'
import { Caption, Hint } from '../plan/PlanFields.tsx'
import { Icon } from '../ui/kit.tsx'
import { ListPanel } from '../ui/Listbox.tsx'
import { useListbox } from '../ui/useListbox.ts'
import { SavingsArt, SpendingArt } from './WalletTypeArt.tsx'
import { tr } from '../i18n/i18n.ts'

const TYPES = {
  spending: { name: tr('Spending'), text: tr('In your budget'), art: <SpendingArt /> },
  savings: { name: tr('Savings'), text: tr('Kept apart'), art: <SavingsArt /> },
}

/** One type: its drawing, its name and what it means. */
function Choice({ type, artClass }: { type: Wallet['type']; artClass: string }) {
  const { name, text, art } = TYPES[type]
  return (
    <>
      <span className={`shrink-0 ${artClass}`}>{art}</span>
      <span className="flex min-w-0 flex-1 flex-col whitespace-nowrap">
        <b className="text-base leading-tight font-black max-[21.875rem]:text-[0.9375rem]">{name}</b>
        <small className="text-[0.78125rem] leading-[1.35] font-bold text-muted max-[21.875rem]:text-[0.71875rem]">{text}</small>
      </span>
    </>
  )
}

/** The dropdown with its label. `lock`: why it can't change, if it can't. */
export function TypePicker({ value, onChange, lock }: { value: Wallet['type']; onChange: (type: Wallet['type']) => void; lock: string | null }) {
  const { open, toggle, close, box, list, onKeyDown } = useListbox()
  const label = tr('What is it for?')
  return (
    <div className="flex flex-col gap-[0.4375rem]">
      <Caption>{label}</Caption>
      {/* Not positioned on phones, so the list and its shade cover the whole sheet. */}
      <div ref={box} onKeyDown={onKeyDown} className="sm:relative">
        <button type="button" disabled={!!lock} onClick={toggle} aria-haspopup="listbox" aria-expanded={open} aria-label={`${label} ${TYPES[value].name}`}
          className={`flex h-[3.625rem] w-full items-center gap-3 rounded-[1.25rem] bg-page pr-3.5 pl-3 text-left enabled:hover:brightness-98 sm:h-16 sm:pr-[1.125rem] sm:pl-3.5 ${open ? 'ring-[2.5px] ring-blue' : ''}`}>
          <Choice type={value} artClass="size-[2.375rem]" />
          {!lock && <Icon name="chevron-down" className={`size-[1.125rem] shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />}
        </button>
        {open && (
          <ListPanel ref={list} label={label} titled={false} onClose={close} className="sm:inset-x-0">
            {(['spending', 'savings'] as const).map((type) => (
              <button key={type} type="button" role="option" aria-selected={type === value} onClick={() => { onChange(type); close() }}
                className={`flex min-w-0 items-center gap-[0.5625rem] rounded-[1.25rem] p-2.5 text-left max-[21.875rem]:gap-1.5 max-[21.875rem]:px-1.5 sm:gap-[0.6875rem] sm:p-3 ${type === value ? 'bg-blue-tint inset-ring-[2.5px] inset-ring-blue' : 'bg-page hover:brightness-98'}`}>
                <Choice type={type} artClass="size-10 max-[21.875rem]:size-8 sm:size-[2.625rem]" />
              </button>
            ))}
          </ListPanel>
        )}
      </div>
      {lock && <Hint>{lock}</Hint>}
    </div>
  )
}
