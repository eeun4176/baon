/*
 * Sheet.tsx · The window of Add entry, Add to Plan and the wallet pop-ups. Phones: a sheet from the bottom that never
 * scrolls as a whole, so its top and its button stay in place. Wider (640px and up): a centered window.
 * The window itself gets focus, so typing an amount works right away. Short messages and forms use Modal.tsx.
 */
import type { ReactNode, RefObject } from 'react'
import { Icon } from './kit.tsx'
import { useDialog } from './useDialog.ts'
import { tr } from '../i18n/i18n.ts'

/** The round X on the right of the window's top row. */
export function SheetClose({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" onClick={onClose} aria-label={tr('Close')} title={tr('Close (Esc)')} className="grid size-11 shrink-0 place-items-center rounded-full bg-pebble hover:bg-pebble-2">
      <Icon name="x" className="size-5" />
    </button>
  )
}

/** The window. `ref`: for the code that listens to its keys; `className`: its width and padding on wider screens. */
export function Sheet({ ref, label, onClose, className, children }: { ref: RefObject<HTMLDialogElement | null>; label: string; onClose: () => void; className: string; children: ReactNode }) {
  const dialog = useDialog(ref, onClose, (el) => el.focus({ preventScroll: true }))
  return (
    <dialog {...dialog} ref={ref} tabIndex={-1} aria-label={label}
      className="m-0 h-dvh max-h-none w-full max-w-none overflow-clip border-0 bg-transparent p-0 text-ink outline-none open:flex items-start sm:overflow-y-auto sm:px-3 sm:py-8">
      {/* The window clips and never scrolls on phones: focus would scroll it while the sheet is still sliding up.
          A low screen (a phone on its side) scrolls the whole window, or its button would be cut off. */}
      <div className={`group relative mt-auto flex max-h-[calc(100dvh-2rem)] w-full animate-sheet flex-col overflow-clip rounded-t-[2rem] bg-card px-4 pt-4 pb-[max(env(safe-area-inset-bottom),1.125rem)] sm:m-auto sm:animate-dialog sm:rounded-[2.25rem] sm:shadow-2xl sm:max-h-none sm:[@media(min-height:40rem)]:max-h-full sm:transition-[max-width] sm:duration-300 ${className}`}>
        {children}
      </div>
    </dialog>
  )
}
