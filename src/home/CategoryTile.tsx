/*
 * CategoryTile.tsx · The rounded picture tile beside an entry or a Heads up item: a category's or income
 * source's stamp on a soft tint of its color (works on light and dark cards), or a plain icon.
 */
import { categoryIcon, categoryStampImage } from '../add/categories.ts'
import type { Source } from '../ledger/ledger.ts'
import { capsuleStyle } from '../ui/capsule.ts'
import { Icon, type IconName } from '../ui/kit.tsx'

/** Decorative tile. `icon` = no category: moves, utang, balance changes. */
export function CategoryTile({ categoryId, source, icon }: { categoryId?: string; source?: Source; icon?: IconName }) {
  const stamp = source ? `/icons/stamps/${source}-stamp.svg` : categoryStampImage(categoryId)
  return (
    <span aria-hidden="true" style={capsuleStyle(categoryId, source)} className={`grid size-11 shrink-0 place-items-center rounded-[29%] ${icon ? 'bg-pebble text-muted' : 'bg-[color-mix(in_srgb,var(--wash)_60%,transparent)]'}`}>
      {!icon && stamp ? <img src={stamp} alt="" className="size-[74%]" /> : <Icon name={icon ?? categoryIcon(categoryId) ?? 'tag'} className="size-5" />}
    </span>
  )
}
