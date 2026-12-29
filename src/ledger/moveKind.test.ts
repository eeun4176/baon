/* moveKind.test.ts · Add's Move tab stores the right kind for each pair of wallets, and the ledger accepts it. */
import { describe, expect, it } from 'vitest'
import { checkTransaction, moveKind, type Transaction, type Wallet } from './ledger.ts'

const wallet = (id: string, type: Wallet['type']): Wallet => ({ id, name: id, type, openingCentavos: 0, archived: false })
const cash = wallet('cash', 'spending'), gcash = wallet('gcash', 'spending'), savings = wallet('savings', 'savings')
const wallets = [cash, gcash, savings]

describe('moveKind', () => {
  it.each([
    [cash, gcash, 'transfer'],
    [cash, savings, 'save'],
    [savings, gcash, 'withdraw'],
  ] as const)('%s → %s is a valid %s', (from, to, kind) => {
    expect(moveKind(from, to)).toBe(kind)
    const tx: Transaction = { id: 't', kind, amountCentavos: 100, walletId: from.id, toWalletId: to.id, occurredAt: '2026-12-29T12:00:00+08:00' }
    expect(checkTransaction(tx, wallets)).toBeNull()
  })
})
