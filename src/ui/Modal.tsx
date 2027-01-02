/*
 * Modal.tsx · Shared pop-up shell (native <dialog>: focus trap, dimmed backdrop; closing and focus are in useDialog.ts).
 * Phones: sheet that slides up from the bottom. Desktop: centered card.
 * For messages and short forms. Windows with an amount and its calculator use Sheet.tsx.
 */
import { useRef, type ReactNode } from 'react'
import { Icon } from './kit.tsx'
import { useDialog } from './useDialog.ts'
import { tr } from '../i18n/i18n.ts'

/** Native <dialog> shell (focus trap + Esc): sheet from the bottom on phones, card on desktop. */
export function Modal({ title, onClose, children, showClose = true, headerSpacing = 'mb-4' }: {
  title: string
  onClose: () => void
  children: ReactNode
  showClose?: boolean
  headerSpacing?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // showModal() focuses the close button. On desktop, start in the first field instead (phones: that would pop up the keyboard).
  const dialog = useDialog(ref, onClose, (el) => {
    if (window.matchMedia('(min-width: 768px)').matches) el.querySelector<HTMLInputElement>('input:not([type=file], [type=checkbox], [type=radio])')?.focus()
  })
  return (
    <dialog
      {...dialog}
      ref={ref}
      aria-label={title}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none animate-sheet overflow-y-auto rounded-t-[32px] border-0 bg-card p-0 text-ink shadow-2xl md:m-auto md:max-w-lg md:animate-dialog md:rounded-[32px]"
    >
      <div className="p-4 pb-[max(env(safe-area-inset-bottom),1.25rem)] sm:p-5 md:p-6">
        <div className={`${headerSpacing} flex items-center justify-between gap-3`}>
          <h2 className="text-xl font-black md:text-2xl">{title}</h2>
          {showClose && (
            <button type="button" onClick={onClose} aria-label={tr('Close')} className="grid size-11 shrink-0 place-items-center rounded-full bg-pebble hover:bg-pebble-2">
              <Icon name="x" className="size-5" />
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  )
}
