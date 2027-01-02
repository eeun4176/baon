/*
 * Listbox.tsx · A list of choices under a button: the wallet picker, and Spending or Savings in Edit wallet.
 * Wider screens: a panel under the button. Phones: a small sheet over the window, with its title.
 * Its keyboard and its button: useListbox.ts.
 */
import type { ReactNode, RefObject } from 'react'

/** The open list, in two columns. `ref`, `onClose`: from useListbox. `titled`: its title also shows on wider screens; `className`: its width and place there. */
export function ListPanel({ ref, label, titled = true, onClose, className, children }: { ref: RefObject<HTMLDivElement | null>; label: string; titled?: boolean; onClose: () => void; className: string; children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 z-10 animate-fade bg-black/40 sm:hidden" />
      <div ref={ref} role="listbox" aria-label={label}
        className={`absolute z-20 overflow-y-auto overscroll-contain rounded-[1.625rem] bg-card p-3.5 text-ink shadow-2xl ring-1 ring-pebble-2 animate-rise max-sm:inset-x-2 max-sm:bottom-2 max-sm:max-h-[72%] sm:top-full sm:mt-2 sm:max-h-[min(22rem,50dvh)] ${className}`}>
        <strong aria-hidden="true" className={`block px-1 pb-2.5 text-[0.9375rem] font-black ${titled ? '' : 'sm:hidden'}`}>{label}</strong>
        <div className="grid grid-cols-2 gap-2">{children}</div>
      </div>
    </>
  )
}
