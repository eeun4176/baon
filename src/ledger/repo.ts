/*
 * repo.ts · Saves and loads wallets and transactions through the encrypted vault.
 * Every record is checked with Zod on the way in AND on the way out,
 * so a corrupted or tampered record can't reach the math.
 */
import * as z from 'zod/mini'
import type { Vault } from '../vault/vault.ts'
import { checkTransaction, sortWallets, TransactionSchema, WalletSchema, type Transaction, type Wallet } from './ledger.ts'

/** Validates and saves a wallet (insert or update). */
export async function saveWallet(vault: Vault, wallet: Wallet): Promise<void> {
  await vault.put('wallet', wallet.id, WalletSchema.parse(wallet))
}

/**
 * Changes only a wallet's card color and design (none = Auto, plain), on its newest stored copy, so a tap on a
 * color can't undo a change made in another window or just synced. Returns the saved wallet.
 */
export async function saveWalletLook(vault: Vault, id: string, look: Pick<Wallet, 'color' | 'design'>): Promise<Wallet> {
  const wallet = { ...WalletSchema.parse(await vault.get(id)), color: look.color, design: look.design }
  await saveWallet(vault, wallet)
  return wallet
}

/** Loads and validates every wallet (Cash first, savings last). */
export async function loadWallets(vault: Vault): Promise<Wallet[]> {
  return sortWallets(z.array(WalletSchema).parse(await vault.list('wallet')))
}

/**
 * Validates and saves a transaction. Throws with a plain-language message
 * if it breaks a wallet rule (e.g. spending straight from savings).
 */
export async function saveTransaction(vault: Vault, tx: Transaction, wallets: Wallet[]): Promise<void> {
  const parsed = TransactionSchema.parse(tx)
  const problem = checkTransaction(parsed, wallets)
  if (problem) throw new Error(problem)
  await vault.put('transaction', parsed.id, parsed)
}

/**
 * Loads and validates every transaction, oldest first. A record that fails the check is left out
 * (and stays stored untouched), so an entry type from a newer Baon synced from another device,
 * or one bad record, can't stop the app from opening; it never reaches the math either way.
 */
export async function loadTransactions(vault: Vault): Promise<Transaction[]> {
  const txs: Transaction[] = []
  for (const record of await vault.list('transaction')) {
    const parsed = TransactionSchema.safeParse(record)
    if (parsed.success) txs.push(parsed.data)
  }
  return txs.sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt))
}

/** Deletes a transaction (used by Undo and by delete in History). */
export function deleteTransaction(vault: Vault, id: string): Promise<void> {
  return vault.remove(id)
}
