/*
 * SavingsGoals.tsx · Plan's savings goals: each fills up like a bar behind its name. The pill shows the share saved;
 * tap it to see the money, tap again to go back. Tapping the name changes the goal.
 * A goal is stored on its Savings wallet and filled by that wallet's balance (goals.ts).
 */
import { useState } from 'react'
import { manilaDate } from '../budget/days.ts'
import { EmptyState, SproutArt } from '../home/EmptyState.tsx'
import { balances, type Wallet } from '../ledger/ledger.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { goalProgress } from './goals.ts'
import { SectionTitle } from './SectionTitle.tsx'
import { tr } from '../i18n/i18n.ts'

/** One goal. `compact`: a little lower, when there are more than three. */
function Goal({ wallet, balance, compact, onEdit }: { wallet: Wallet; balance: number; compact: boolean; onEdit: () => void }) {
  const [showMoney, setShowMoney] = useState(false)
  const name = wallet.goalName ?? wallet.name, target = wallet.goalCentavos!
  const p = goalProgress(balance, target, wallet.goalDate, manilaDate())
  const saved = formatPeso(Math.max(0, balance)), percent = `${p.percent}%`
  const pace = p.left === 0 ? tr('Goal reached') : p.late ? tr('Date passed') : p.perWeek ? tr('{0} a week', formatPeso(p.perWeek)) : tr('{0} to go', formatPeso(p.left))
  return (
    <li className={`relative isolate flex shrink-0 items-center gap-2.5 overflow-hidden rounded-[1.25rem] bg-page pr-2.5 ${compact ? 'min-h-[3.375rem]' : 'min-h-15'}`}>
      <span aria-hidden="true" style={{ width: percent }} className="absolute inset-y-0 left-0 -z-10 origin-left animate-grow-x rounded-[1.25rem] bg-goal" />
      <button type="button" title={tr('Edit')} onClick={onEdit} className="flex min-w-0 flex-1 flex-col justify-center self-stretch rounded-[1.25rem] pl-4 text-left text-[0.9375rem] leading-[1.3] font-extrabold hover:text-blue">
        <span className="max-w-full truncate">{name}</span>
        <span className="max-w-full truncate text-[0.8125rem] font-bold text-ink/68">{showMoney ? tr('of {0}', formatPeso(target)) : pace}</span>
      </button>
      <button type="button" title={showMoney ? tr('Show the percentage') : tr('Show the money')} aria-label={tr('{0}: {1} of {2}, {3} saved', name, saved, formatPeso(target), percent)} onClick={() => setShowMoney(!showMoney)}
        className="relative h-[2.125rem] min-w-[3.625rem] shrink-0 rounded-full bg-card px-3 text-[0.9375rem] font-black tracking-tight shadow-sm after:absolute after:-inset-x-1 after:-inset-y-1.5">
        {showMoney ? saved : percent}</button>
    </li>
  )
}

/** The card. More than three goals scroll inside it, unless the page is one column. */
export function SavingsGoals({ onAdd, onEdit }: { onAdd: () => void; onEdit: (wallet: Wallet) => void }) {
  const { wallets, transactions } = useSession()
  const goals = wallets.filter((w) => w.type === 'savings' && !w.archived && w.goalCentavos)
  const all = balances(wallets, transactions)
  const many = goals.length > 3
  return (
    <section aria-labelledby="goals-title" className="flex min-w-[min(100%,18.125rem)] flex-[1_1_15.625rem] flex-col rounded-[2rem] bg-card p-[1.625rem]">
      <SectionTitle id="goals-title" title={tr('Savings goals')} add={tr('Add a goal')} onAdd={onAdd} />
      {goals.length ? (
        <ul className={`-mx-2 mt-3.5 flex flex-col gap-2 ${many ? '[scrollbar-width:none] @min-[46.25rem]/plan:max-h-[13.375rem] @min-[46.25rem]/plan:overflow-y-auto @min-[46.25rem]/plan:overscroll-contain @min-[46.25rem]/plan:mask-[linear-gradient(#000_calc(100%-1.625rem),transparent)] @min-[46.25rem]/plan:pb-[1.375rem]' : ''}`}>
          {goals.map((w) => <Goal key={w.id} wallet={w} balance={all.get(w.id) ?? 0} compact={many} onEdit={() => onEdit(w)} />)}
        </ul>
      ) : (
        <EmptyState row art={<SproutArt />} title={tr('Plant your first ipon')} text={tr('₱20 a day becomes ₱600 a month.')} action={{ label: tr('Set a goal'), icon: 'plus', onClick: onAdd }} className="my-auto pt-2.5 [&>svg]:w-[5.25rem]" />
      )}
    </section>
  )
}
