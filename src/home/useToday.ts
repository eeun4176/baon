/*
 * useToday.ts · Today's numbers, computed from the in-memory session records.
 * Shared by Home and "How it's counted" so both always agree, and recomputed
 * instantly when an expense is added or undone.
 */
import { useMemo } from 'react'
import { breakOn, type Allowance } from '../budget/allowance.ts'
import { budgetDayList, safeToSpend, type SafeToSpend } from '../budget/safeToSpend.ts'
import type { Transaction, Wallet } from '../ledger/ledger.ts'
import { budgetSpending, setAsideTotal } from '../plan/school.ts'
import { useSession } from '../session.ts'

export interface Today {
  result: SafeToSpend
  allowance: Allowance
  spendingWallets: Wallet[] // the wallets the budget is made of
  budgetDays: string[] // the days the money covers, e.g. We Th Fr Sa
  breakUntil: string | undefined // last day of a "No classes" break that covers today
  budgetTransactions: Transaction[] // the entries to compare with a day's budget, see budgetSpending()
}

/** Today's numbers for the signed-in student. */
export function useToday(): Today {
  const { wallets, transactions, allowance, schoolExpenses } = useSession()
  return useMemo(() => {
    const budgetTransactions = budgetSpending(transactions, schoolExpenses)
    const result = safeToSpend({ wallets, transactions, budgetTransactions, allowance, setAsideCentavos: setAsideTotal(schoolExpenses, transactions) })
    return {
      result,
      allowance,
      spendingWallets: wallets.filter((w) => w.type === 'spending' && !w.archived),
      budgetDays: budgetDayList(result.today, allowance),
      breakUntil: breakOn(result.today, allowance)?.to,
      budgetTransactions,
    }
  }, [wallets, transactions, allowance, schoolExpenses])
}
