/*
 * PanelTitle.tsx · Title row of Home's right-hand cards: the title and a round arrow to another page.
 */
import { Link } from 'react-router'
import { Icon } from '../ui/kit.tsx'

/** A card's title; `label` names the arrow, which opens `to`. */
export function PanelTitle({ id, title, to, label }: { id: string; title: string; to: string; label: string }) {
  return (
    <div className="flex items-center justify-between gap-2.5">
      <h2 id={id} className="text-[1.0625rem] font-black">{title}</h2>
      <Link to={to} aria-label={label} title={label} className="relative grid size-8 shrink-0 place-items-center rounded-full bg-pebble before:absolute before:-inset-2 hover:bg-pebble-2">
        <Icon name="arrow" className="size-4" />
      </Link>
    </div>
  )
}
