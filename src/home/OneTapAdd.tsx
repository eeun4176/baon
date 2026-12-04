/*
 * OneTapAdd.tsx — Home's "One-tap add" card (design: Jeep ₱15, Lunch ₱80, Print ₱5,
 * Load ₱50). One tap logs the expense right away (the button's wallet, else the
 * last-used one), then shows Undo for 5 seconds (plan criterion C1: ≤ 2 taps).
 * The edit icon opens the button editor; after the same expense is logged 3 times the card
 * offers to make it a button.
 */
import { useMemo, useState } from 'react'
import { lastUsedWalletId } from '../add/categories.ts'
import { presetIcon, suggestPreset, type Preset } from '../add/presets.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { Icon } from '../ui/kit.tsx'
import { PresetEditor } from './PresetEditor.tsx'
import { tr } from '../i18n/i18n.ts'

/** Grid of one-tap buttons + edit action + the "Make it a button?" suggestion. */
export function OneTapAdd() {
  const { transactions, wallets, presets, savePresets, addTransaction, removeTransaction, showToast } = useSession()
  const [busy, setBusy] = useState<string | null>(null)
  const [editor, setEditor] = useState<'list' | 'new' | null>(null)
  const suggestion = useMemo(() => suggestPreset(transactions, presets), [transactions, presets])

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
    <section aria-labelledby="onetap-title" className="animate-rise rounded-[26px] bg-card p-[1.125rem] lg:rounded-[32px] lg:px-[1.625rem] lg:py-[1.375rem]">
      <div className="flex items-center justify-between gap-3">
        <h2 id="onetap-title" className="text-base font-black lg:text-lg">{tr('One-tap add')}</h2>
        <button type="button" onClick={() => setEditor('list')} aria-label={tr('Edit')} title={tr('Edit')} className="-mr-2 grid size-9 place-items-center rounded-full bg-blue-tint text-blue hover:brightness-95">
          <Icon name="pencil" className="size-4" />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 lg:mt-3.5 lg:grid-cols-4 lg:gap-2.5">
        {presets.items.map((p, i) => (
          <button
            key={p.id}
            type="button"
            disabled={busy !== null}
            onClick={() => log(p)}
            aria-label={tr('Add {0}, {1}', p.label, formatPeso(p.amountCentavos))}
            className="flex min-h-[3.375rem] min-w-0 animate-rise items-center justify-center gap-2 rounded-[18px] bg-page px-3 font-extrabold hover:bg-pebble active:bg-pebble disabled:opacity-60 lg:min-h-15 lg:gap-2.5 lg:rounded-[20px] lg:text-base"
            style={{ animationDelay: `${i * 30}ms` }}
          >
            <Icon name={presetIcon(p)} className="size-5 shrink-0 text-blue lg:size-[1.375rem]" />
            <span className="truncate">{p.label} {formatPeso(p.amountCentavos)}</span>
          </button>
        ))}
        {presets.items.length === 0 && (
          <button type="button" onClick={() => setEditor('new')} className="col-span-2 flex min-h-14 items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-pebble-2 font-black text-blue lg:col-span-4">
            <Icon name="plus" className="size-5" /> {tr('Add a one-tap button')}</button>
        )}
      </div>

      {suggestion && (
        <div className="mt-4 animate-rise rounded-[20px] bg-blue-tint p-4">
          <p className="font-bold">
            {tr('You logged')}{' '}<strong className="font-black">{suggestion.label} {formatPeso(suggestion.amountCentavos)}</strong> {suggestion.times} {tr('times. Make it a one-tap button?')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => answer(true)} className="min-h-11 rounded-full bg-blue px-5 font-black text-white">{tr('Add button')}</button>
            <button type="button" onClick={() => answer(false)} className="min-h-11 rounded-full px-4 font-extrabold text-muted hover:bg-card">{tr('No thanks')}</button>
          </div>
        </div>
      )}

      {editor && <PresetEditor startNew={editor === 'new'} onClose={() => setEditor(null)} />}
    </section>
  )
}
