/* useSearchShortcut.ts · The "/" key that jumps to a page's search box. */
import { useEffect, type RefObject } from 'react'

/** Focuses a visible search field on `/`, unless the user is already typing or a pop-up is open (there, / divides). */
export function useSearchShortcut(input: RefObject<HTMLInputElement | null>) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.key !== '/') return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select'))) return
      const search = input.current
      if (!search || search.getClientRects().length === 0 || document.querySelector('dialog[open]')) return
      event.preventDefault()
      search.focus()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [input])
}
