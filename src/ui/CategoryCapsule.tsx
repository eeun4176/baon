import { categoryIcon, categoryImage, categoryStampImage } from '../add/categories.ts'
import { CAPSULE_CLASS, CATEGORY_WASH, type CapsuleStyle } from './capsule.ts'
import { CategoryIcon } from './CategoryIcon.tsx'
import type { IconName } from './kit.tsx'
import { Icon } from './kit.tsx'

/** Decorative stamp positioned at the right edge of a capsule. */
export function CapsuleStamp({ src }: { src: string }) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className="pointer-events-none absolute -right-1.5 top-1/2 z-[-1] size-14 -translate-y-1/2 rotate-[-12deg] opacity-30 select-none"
    />
  )
}

/** A selectable capsule shared by the category and money-in pickers. */
export function CapsuleOption({ label, stamp, selected, onSelect, style }: {
  label: string
  stamp?: string
  selected: boolean
  onSelect: () => void
  style: CapsuleStyle
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={`${CAPSULE_CLASS} min-h-12 w-full min-w-0 rounded-[18px] py-[9px] pr-12 pl-5 hover:brightness-110 ${selected ? 'ring-2 ring-blue' : ''}`}
      style={style}
    >
      <span className="relative z-0 min-w-0 truncate">{label}</span>
      {stamp && <CapsuleStamp src={stamp} />}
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
