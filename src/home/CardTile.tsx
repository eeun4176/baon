/*
 * CardTile.tsx · One wallet as a card: in Home's open wallet (grid view), and live in the wallet pop-ups while the
 * student names and colors it. Its paint comes from ui/walletLook.ts.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Wallet } from '../ledger/ledger.ts'
import { Icon } from '../ui/kit.tsx'
import { cardPaint } from '../ui/walletLook.ts'
import { walletIcon } from './walletParts.ts'
import { amountSize, kindOf } from './walletText.ts'
import { tr } from '../i18n/i18n.ts'

/**
 * The card. `corner`: a button at its top right; `children`: one beside the amount; `note`: the bottom line of a wallet
 * without interest. `place` in its group and `delay` (ms) shape how it flies in on Home.
 */
export function CardTile({ wallet, amount, corner, note, place = 0, delay = 0, children }: {
  wallet: Pick<Wallet, 'id' | 'name' | 'type' | 'color' | 'design' | 'group' | 'interestRate'>
  amount: string
  corner?: ReactNode
  note?: string
  place?: number
  delay?: number
  children?: ReactNode
}) {
  const paint = cardPaint(wallet)
  const bottom = wallet.interestRate ? tr('{0}% a year', wallet.interestRate) : note
  return (
    <article
      className="wallet-card group relative flex aspect-[1.586] flex-col justify-between overflow-hidden rounded-[1.25rem] p-3.5 shadow-[0_14px_24px_-16px_rgb(29_31_30/0.65)]"
      style={{ background: paint.background, color: paint.text, '--from-x': `${(1 - (place % 3)) * 104}%`, '--tilt': `${[-9, 6, -5][place % 3]}deg`, '--delay': `${delay}ms` } as CSSProperties}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span className="flex min-w-0 items-center gap-2">
          <span className="grid size-7 shrink-0 place-items-center rounded-[0.5625rem] bg-current/20"><Icon name={walletIcon(wallet)} className="size-[0.9375rem]" /></span>
          <span className="min-w-0">
            <span title={wallet.name} className="block truncate text-sm leading-tight font-black">{wallet.name}</span>
            <span className="block text-[0.6875rem] leading-tight font-extrabold">{kindOf(wallet)}</span>
          </span>
        </span>
        {corner}
      </div>
      <div>
        <span className="flex items-center gap-1">
          <span className={`leading-tight font-black tracking-[-0.02em] whitespace-nowrap ${amountSize(amount, ['text-[1.375rem]', 'text-lg', 'text-sm'])}`}>{amount}</span>
          <span className="-my-1">{children}</span>
        </span>
        {bottom && <span className="block text-[0.6875rem] leading-tight font-extrabold">{bottom}</span>}
      </div>
    </article>
  )
}
