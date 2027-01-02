/*
 * LiveCard.tsx · The large card of the wallet pop-ups. It changes while the student types: icon, name, kind, balance, interest
 * and color. In Edit wallet it's also where the real balance is typed. Home's smaller cards are CardTile.tsx.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { Wallet } from '../ledger/ledger.ts'
import { Icon } from '../ui/kit.tsx'
import { cardPaint } from '../ui/walletLook.ts'
import { walletIcon } from './walletParts.ts'

/** The card's shape and place: 292px wide, 300px on phones, narrower where the screen is small (`className`: how low). */
const SHAPE = 'mx-auto flex aspect-[1.586] max-w-full flex-col rounded-3xl px-[18px] pt-[17px] pb-[15px] text-left shadow-[0_18px_28px_-18px_rgb(29_31_30/0.7)] transition-[background] duration-250 sm:w-[292px]'

/** Width of the digits in letters, so a long balance gets smaller instead of being cut. */
const lengthOf = (digits: string) => [...digits].reduce((sum, c) => sum + (/[,.]/.test(c) ? 0.24 : 0.6), 0.1).toFixed(2)

/**
 * The card. `kind`: under its name; `digits`: the balance without ₱ (`negative`: below ₱0); `top`: the line above it
 * (`wrong`: it says what's wrong); `bottom`: the line below it, in a pill when `marked`; `spoken`: the balance for screen
 * readers, where it can be typed (`onTap`).
 */
export function LiveCard({ wallet, name, kind, digits, negative = false, top, wrong = false, bottom, marked = false, spoken, onTap, className }: {
  wallet: Pick<Wallet, 'id' | 'name' | 'type' | 'color' | 'design' | 'group'>
  name: string
  kind: string
  digits: string
  negative?: boolean
  top?: ReactNode
  wrong?: boolean
  bottom?: string
  marked?: boolean
  spoken?: string
  onTap?: () => void
  className: string
}) {
  const paint = cardPaint(wallet)
  return (
    <article onClick={onTap} className={`${SHAPE} ${onTap ? 'cursor-pointer' : ''} ${className}`} style={{ background: paint.background, color: paint.text }}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid size-[34px] shrink-0 place-items-center rounded-[11px] bg-current/20"><Icon name={walletIcon(wallet)} className="size-[17px]" /></span>
        <span className="flex min-w-0 flex-col whitespace-nowrap">
          <b className="truncate text-base leading-[1.2] font-black sm:text-[16px]">{name}</b>
          <small className="text-[12px] leading-[1.35] font-extrabold">{kind}</small>
        </span>
      </div>
      <p className={`mt-auto h-[18px] shrink-0 truncate text-[12.5px] leading-[18px] ${wrong ? 'font-black' : 'font-extrabold'}`}>{top}</p>
      <p role={spoken ? 'status' : undefined} className="@container flex h-11 shrink-0 items-center gap-[3px] font-black tracking-[-0.04em] whitespace-nowrap">
        {spoken && <span className="sr-only">{spoken}</span>}
        <span aria-hidden={!!spoken} className="mb-2 self-end text-[19px] leading-none tracking-normal">{negative ? '−₱' : '₱'}</span>
        <span aria-hidden={!!spoken} style={{ '--em': lengthOf(digits) } as CSSProperties} className={`leading-none ${onTap ? 'text-[length:min(40px,calc((100cqw-76px)/var(--em)))]' : 'text-[length:min(40px,calc((100cqw-40px)/var(--em)))]'}`}>{digits}</span>
        {onTap && (
          <>
            <span aria-hidden="true" className="add-caret hidden h-7 w-[2.5px] rounded-full bg-current sm:block" />
            <span aria-hidden="true" className="ml-2 grid size-7 shrink-0 place-items-center rounded-full bg-current/20"><Icon name="pencil" className="size-[15px]" /></span>
          </>
        )}
      </p>
      <p aria-live={spoken ? 'polite' : undefined} className={`h-6 shrink-0 self-start text-[12.5px] leading-6 whitespace-nowrap ${marked ? '-ml-[3px] rounded-full bg-current/20 px-2.5 font-black' : 'font-extrabold'}`}>{bottom}</p>
    </article>
  )
}
