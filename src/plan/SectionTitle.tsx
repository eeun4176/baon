/*
 * SectionTitle.tsx · The title of a Plan section (Savings goals, Utang, Category limits) with a round "+" beside it.
 */
import { Icon } from '../ui/kit.tsx'

/** Title and "+" button. `add`: what the button does, for screen readers and on hover. */
export function SectionTitle({ id, title, add, onAdd }: { id: string; title: string; add: string; onAdd: () => void }) {
  return (
    <div className="flex min-h-8 items-center justify-between gap-2.5">
      <h2 id={id} className="text-[1.0625rem] font-black">{title}</h2>
      <button type="button" aria-label={add} title={add} onClick={onAdd} className="relative grid size-8 shrink-0 place-items-center rounded-full bg-pebble-2 after:absolute after:-inset-1.5 hover:bg-bar">
        <Icon name="plus" className="size-[1.0625rem]" />
      </button>
    </div>
  )
}
