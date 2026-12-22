import type { CSSProperties } from 'react'
import type { Source } from '../ledger/ledger.ts'

export const CATEGORY_WASH: Record<string, string> = {
  fare: 'rgba(20, 184, 166, 0.30)',
  food: 'rgba(255, 132, 56, 0.30)',
  school: 'rgba(242, 161, 0, 0.30)',
  shopping: 'rgba(240, 83, 155, 0.30)',
  health: 'rgba(239, 68, 68, 0.30)',
  gifts: 'rgba(52, 185, 107, 0.30)',
  fun: 'rgba(201, 75, 224, 0.30)',
  load: 'rgba(139, 92, 246, 0.30)',
  other: 'rgba(123, 132, 148, 0.30)',
}

const INCOME_WASH: Record<Source, string> = {
  allowance: 'rgba(240, 83, 155, 0.30)',
  scholarship: 'rgba(139, 92, 246, 0.30)',
  salary: 'rgba(255, 132, 56, 0.30)',
  gift: 'rgba(52, 185, 107, 0.30)',
  other: 'rgba(123, 132, 148, 0.30)',
}

export const CAPSULE_CLASS = 'relative isolate inline-flex max-w-full items-center gap-2.5 overflow-hidden bg-[var(--capsule-bg)] text-[15px] leading-none font-extrabold text-[var(--capsule-text)] before:pointer-events-none before:absolute before:inset-0 before:z-[-2] before:bg-[linear-gradient(90deg,transparent_var(--wash-start,25%),var(--wash))] before:content-[\'\']'

export type CapsuleStyle = CSSProperties & { '--wash': string; '--wash-start'?: string; '--capsule-bg'?: string }

/** Wash behind a transaction capsule, keyed by its expense category or income source. */
export function capsuleStyle(categoryId?: string, source?: Source): CapsuleStyle {
  return { '--wash': source ? INCOME_WASH[source] : CATEGORY_WASH[categoryId ?? 'other'] ?? CATEGORY_WASH.other } as CapsuleStyle
}
