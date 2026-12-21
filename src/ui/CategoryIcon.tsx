import { categoryIcon, categoryImage } from '../add/categories.ts'
import { Icon } from './kit.tsx'

/** Supplied illustrations for built-in categories, with the existing icon for other categories. */
export function CategoryIcon({ categoryId, className }: { categoryId: string; className: string }) {
  const image = categoryImage(categoryId)
  return image
    ? <img src={image} alt="" aria-hidden="true" className={className} />
    : <Icon name={categoryIcon(categoryId) ?? 'tag'} className={className} />
}
