/*
 * OneTapAdd.tsx · Home's "One-tap add", straight on the page without a card (design: Jeep ₱15, Lunch ₱80, Print ₱5,
 * Load ₱50). One tap logs the expense right away (the button's wallet, else the
 * last-used one), then shows Undo for 5 seconds (plan criterion C1: ≤ 2 taps).
 * The buttons scroll sideways, with faded edges; on phones each is as wide as its text, up to half the row.
 * The edit icon opens the button editor; after the same expense is logged 3 times it offers to make it a button.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { lastUsedWalletId } from '../add/categories.ts'
import { suggestPreset, type Preset } from '../add/presets.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { CategoryCapsuleContent } from '../ui/CategoryCapsule.tsx'
import { CAPSULE_CLASS, capsuleStyle } from '../ui/capsule.ts'
import { Icon } from '../ui/kit.tsx'
import { PresetEditor } from './PresetEditor.tsx'
import { tr } from '../i18n/i18n.ts'

/** Row of one-tap buttons + edit action + the "Make it a button?" suggestion. */
export function OneTapAdd() {
  const { transactions, wallets, presets, savePresets, addTransaction, removeTransaction, showToast } = useSession()
  const [busy, setBusy] = useState<string | null>(null)
  const [editor, setEditor] = useState<'list' | 'new' | null>(null)
  const suggestion = useMemo(() => suggestPreset(transactions, presets), [transactions, presets])
  const oneTapRef = useRef<HTMLDivElement>(null)
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false })

  useEffect(() => {
    const row = oneTapRef.current
    if (!row) return

    function updateScrollEdges() {
      const currentRow = oneTapRef.current
      if (!currentRow) return
      const left = currentRow.scrollLeft > 0
      const right = currentRow.scrollLeft + currentRow.clientWidth < currentRow.scrollWidth - 1
      setScrollEdges((current) => current.left === left && current.right === right ? current : { left, right })
    }

    updateScrollEdges()
    row.addEventListener('scroll', updateScrollEdges, { passive: true })
    const observer = new ResizeObserver(updateScrollEdges)
    observer.observe(row)
    return () => {
      row.removeEventListener('scroll', updateScrollEdges)
      observer.disconnect()
    }
  }, [presets.items]) // a rename can change a width too

  /** Logs a button as an expense now, with Undo. */
  async function log(p: Preset) {
    const fixed = wallets.find((w) => w.id === p.walletId && w.type === 'spending' && !w.archived)
    const walletId = fixed?.id ?? lastUsedWalletId(transactions, wallets.find((w) => w.type === 'spending')?.id ?? 'cash')
    const id = crypto.randomUUID()
    setBusy(p.id)
    try {
      await addTransaction({
        id, kind: 'expense', amountCentavos: p.amountCentavos, walletId,
        categoryId: p.categoryId, occurredAt: new Date().toISOString(), note: p.label,
      })
      showToast({ message: tr('Saved {0} · {1}', formatPeso(p.amountCentavos), p.label), undo: () => removeTransaction(id) })
    } catch (e) {
      showToast({ message: e instanceof Error ? e.message : tr('Couldn’t save. Try again.') })
    } finally {
      setBusy(null)
    }
  }

  /** Accepts or dismisses the suggestion, with Undo. */
  async function answer(accept: boolean) {
    if (!suggestion) return
    const before = presets
    const { key, label, amountCentavos, categoryId } = suggestion
    await savePresets(
      accept
        ? { ...presets, items: [...presets.items, { id: crypto.randomUUID(), label, amountCentavos, categoryId }] }
        : { ...presets, dismissed: [...presets.dismissed, key] },
    )
    showToast({ message: accept ? tr('Added {0} {1} to one-tap', label, formatPeso(amountCentavos)) : tr('Okay, we won’t ask again'), undo: () => savePresets(before) })
  }

  return (
    <section aria-labelledby="onetap-title" className="animate-rise py-1">
      <div className="flex items-center justify-between gap-3 px-1.5">
        <h2 id="onetap-title" className="text-[1.0625rem] font-black">{tr('One-tap add')}</h2>
        <button type="button" onClick={() => setEditor('list')} aria-label={tr('Edit')} title={tr('Edit')} className="relative grid size-9 place-items-center rounded-full text-blue before:absolute before:-inset-1.5 hover:bg-card">
          <Icon name="pencil-line" className="size-[1.125rem]" />
        </button>
      </div>

      <div className="relative mt-2">
        <div ref={oneTapRef} tabIndex={0} aria-label={tr('One-tap add')} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-blue sm:grid sm:grid-flow-col sm:auto-cols-[calc((100%_-_1rem)/3)] lg:auto-cols-[max(9.5rem,calc((100%_-_1.875rem)/4))] lg:gap-2.5">
          {presets.items.map((p, i) => (
            <button
              key={p.id}
              type="button"
              disabled={busy !== null}
              onClick={() => log(p)}
              aria-label={tr('Add {0}, {1}', p.label, formatPeso(p.amountCentavos))}
              className={`${CAPSULE_CLASS} min-h-[3.375rem] min-w-0 animate-rise rounded-[20px] max-sm:max-w-[calc((100%_-_0.5rem)/2)] max-sm:min-w-[9rem] max-sm:flex-none sm:w-full shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--wash)_60%,transparent)] px-3.5 pr-12 py-[13px] text-[14px] hover:brightness-110 active:brightness-95 disabled:opacity-60`}
              style={{ ...capsuleStyle(p.categoryId), '--capsule-bg': 'var(--color-card)', animationDelay: `${i * 30}ms` } as CSSProperties}
            >
              <CategoryCapsuleContent categoryId={p.categoryId} label={p.label} suffix={formatPeso(p.amountCentavos)} variant="stamp-only" />
            </button>
          ))}
          {presets.items.length === 0 && (
            <button type="button" onClick={() => setEditor('new')} className="flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-dashed border-pebble-2 px-5 font-extrabold text-blue">
              <Icon name="plus" className="size-5" /> {tr('Add a one-tap button')}</button>
          )}
        </div>
        {scrollEdges.left && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-page to-transparent sm:w-8" />}
        {scrollEdges.right && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-page to-transparent sm:w-8" />}
      </div>

      {suggestion && (
        <div className="mt-4 animate-rise rounded-[20px] bg-blue-tint p-4">
          <p className="font-semibold">
            {tr('You logged')}{' '}<strong className="font-black">{suggestion.label} {formatPeso(suggestion.amountCentavos)}</strong> {suggestion.times} {tr('times. Make it a one-tap button?')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => answer(true)} className="min-h-11 rounded-full bg-blue px-5 font-extrabold text-white">{tr('Add button')}</button>
            <button type="button" onClick={() => answer(false)} className="min-h-11 rounded-full px-4 font-extrabold text-muted hover:bg-card">{tr('No thanks')}</button>
          </div>
        </div>
      )}

      {editor && <PresetEditor startNew={editor === 'new'} onClose={() => setEditor(null)} />}
    </section>
  )
}
