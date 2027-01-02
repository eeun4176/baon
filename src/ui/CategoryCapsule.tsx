import type { ReactNode } from 'react'
import { categoryIcon, categoryImage, categoryStampImage } from '../add/categories.ts'
import { CAPSULE_CLASS, CATEGORY_WASH, type CapsuleStyle } from './capsule.ts'
import { CategoryIcon } from './CategoryIcon.tsx'
import type { IconName } from './kit.tsx'
import { Icon } from './kit.tsx'

/** Decorative stamp positioned at the right edge of a capsule. `grid`: the Add window's chips, tucked in the corner. */
export function CapsuleStamp({ src, size = 'regular' }: { src: string; size?: 'regular' | 'form' | 'grid' }) {
  if (size === 'grid') return <img src={src} alt="" aria-hidden="true" className="pointer-events-none absolute right-0.5 bottom-1 z-[-1] size-7 -rotate-8 opacity-55 select-none sm:right-px sm:bottom-px sm:size-12" />
  const formStamp = size === 'form'
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className={`pointer-events-none absolute ${formStamp ? '-right-2 size-[52px]' : '-right-1.5 size-14'} top-1/2 z-[-1] -translate-y-1/2 rotate-[-12deg] ${formStamp ? '' : 'opacity-30'} select-none`}
      style={formStamp ? { opacity: 'var(--capsule-form-stamp-opacity)' } : undefined}
    />
  )
}

/** A selectable capsule shared by the category and money-in pickers. */
export function CapsuleOption({ label, stamp, selected, onSelect, style, layout = 'grid', children }: {
  label: string
  stamp?: string
  selected: boolean
  onSelect: () => void
  style: CapsuleStyle
  layout?: 'grid' | 'form'
  children?: ReactNode
}) {
  const optionStyle = layout === 'form'
    ? { ...style, '--wash-start': '40%', '--capsule-bg': 'var(--capsule-form-bg)' }
    : style
  const layoutClass = layout === 'form'
    ? 'h-12 w-full min-w-0 justify-start rounded-full px-4'
    : 'h-11 w-full min-w-0 rounded-2xl px-3 text-[0.8125rem]! font-black! sm:h-13 sm:rounded-[1.1875rem] sm:px-5 sm:text-base!'
  return (
    <button
      type="button"
      role={layout === 'form' ? undefined : 'radio'}
      aria-checked={layout === 'form' ? undefined : selected}
      aria-pressed={layout === 'form' ? selected : undefined}
      onClick={onSelect}
      className={`${CAPSULE_CLASS} ${layoutClass} hover:brightness-110 ${selected ? (layout === 'form' ? 'ring-2 ring-blue' : 'ring-[2.5px] ring-blue') : ''}`}
      style={optionStyle}
    >
      {children ?? <span className="relative z-0 min-w-0 truncate">{label}</span>}
      {stamp && <CapsuleStamp src={stamp} size={layout} />}
    </button>
  )
}

/** Label, optional category tile, and a decorative stamp kept behind the text. */
export function CategoryCapsuleContent({ categoryId, label, suffix, icon, variant = 'default' }: { categoryId: string; label: string; suffix?: string; icon?: IconName; variant?: 'default' | 'stamp-only' }) {
  const tileColor = CATEGORY_WASH[categoryId] ?? CATEGORY_WASH.other
  const hasImage = categoryImage(categoryId) !== undefined
  const stamp = categoryStampImage(categoryId)
  return (
    <>
      {variant === 'default' && (
        <span
          aria-hidden="true"
          className="relative z-0 grid size-8 shrink-0 place-items-center overflow-hidden rounded-[10px]"
          style={{ backgroundColor: tileColor }}
        >
          {icon
            ? <Icon name={icon} className="size-5" />
            : hasImage
              ? <CategoryIcon categoryId={categoryId} className="size-full" />
              : <Icon name={categoryIcon(categoryId) ?? 'tag'} className="size-5" />}
        </span>
      )}
      <span className="relative z-0 flex min-w-0 items-center gap-1">
        <span className="min-w-0 truncate">{label}</span>
        {suffix && <span className="shrink-0">{suffix}</span>}
      </span>
      {stamp && <CapsuleStamp src={stamp} />}
    </>
  )
}
