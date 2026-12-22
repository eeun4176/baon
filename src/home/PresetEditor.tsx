/*
 * PresetEditor.tsx · "Edit one-tap buttons" pop-up (opened from Home's One-tap add card).
 * List view: reorder (↑ ↓), edit, delete, add (up to 8). Form view: name, amount,
 * category, wallet ("Last used" or a fixed wallet).
 * Changes stay in a draft until Save, so Cancel / Esc throws them away; Save shows Undo.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { acceptTyped, centavosToText } from '../add/keypad.ts'
import { categoryImage, categoryLabel, categoryStampImage, LEGACY_CATEGORIES, pickableCategories } from '../add/categories.ts'
import { MAX_PRESETS, type Preset } from '../add/presets.ts'
import { formatPeso, parsePeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { CategoryIcon } from '../ui/CategoryIcon.tsx'
import { CapsuleOption } from '../ui/CategoryCapsule.tsx'
import { CATEGORY_WASH, capsuleStyle } from '../ui/capsule.ts'
import { Icon } from '../ui/kit.tsx'
import { Modal } from '../ui/Modal.tsx'
import { tr } from '../i18n/i18n.ts'

const field = 'mt-1.5 block min-h-12 w-full rounded-2xl bg-page px-4 text-lg font-semibold text-ink outline-none focus:ring-2 focus:ring-blue/40'
const label = 'block font-extrabold text-muted'
const pill = (on: boolean) => `min-h-11 rounded-full px-4 font-extrabold ${on ? 'bg-ink text-card' : 'bg-pebble hover:bg-pebble-2'}`
const mainButton = 'min-h-13 flex-1 rounded-full bg-blue px-6 text-lg font-extrabold text-white disabled:opacity-60'
const grayButton = 'min-h-13 flex-1 rounded-full bg-pebble px-6 text-lg font-extrabold hover:bg-pebble-2'
const iconButton = 'grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-pebble hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent'

/** Keeps the moved row's entrance animation in sync with its new position. */
const MOVE_ANIMATION_MS = 320

/** Name/amount/category/wallet form for one button. */
function PresetForm({ preset, onDone, onBack }: { preset: Preset | null; onDone: (p: Preset) => void; onBack: () => void }) {
  const { wallets } = useSession()
  const spending = wallets.filter((w) => w.type === 'spending' && !w.archived)
  const [name, setName] = useState(preset?.label ?? '')
  const [amount, setAmount] = useState(preset ? centavosToText(preset.amountCentavos) : '')
  const [categoryId, setCategoryId] = useState(preset?.categoryId ?? 'fare')
  const [walletId, setWalletId] = useState(preset?.walletId ?? '')
  const [error, setError] = useState('')
  const categories = [...pickableCategories(), ...LEGACY_CATEGORIES.filter((c) => c.id === preset?.categoryId)]

  /** Validates and hands the button back to the list. */
  function done(e: FormEvent) {
    e.preventDefault()
    const centavos = parsePeso(amount)
    if (!name.trim()) return setError(tr('Give it a short name, e.g. Tricycle.'))
    if (!centavos) return setError(tr('Enter how much it usually costs.'))
    onDone({
      id: preset?.id ?? crypto.randomUUID(),
      label: name.trim(),
      amountCentavos: centavos,
      categoryId,
      ...(walletId ? { walletId } : {}),
      // keep the starter "Print" printer icon only while it's still a school expense
      ...(preset?.icon && categoryId === preset.categoryId ? { icon: preset.icon } : {}),
    })
  }

  return (
    <form onSubmit={done} noValidate>
      <div className="grid grid-cols-[1fr_8rem] gap-3">
        <label className={label}>
          {tr('Name')}<input value={name} maxLength={24} autoFocus onChange={(e) => { setName(e.target.value); setError('') }} placeholder={tr('e.g. Tricycle')} className={`${field} placeholder:text-muted/60`} />
        </label>
        <label className={label}>
          {tr('Amount')}<span className={`${field} flex items-center gap-1`}>
            <span className="text-muted" aria-hidden="true">₱</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={amount}
              onChange={(e) => { const t = acceptTyped(e.target.value); if (t !== null) { setAmount(t); setError('') } }}
              className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-pebble-2"
            />
          </span>
        </label>
      </div>

      <p className={`${label} mt-4`}>{tr('Category')}</p>
      <div className="mt-1.5 grid grid-cols-2 gap-[10px] min-[460px]:grid-cols-3" role="group" aria-label={tr('Category')}>
        {categories.map((c) => (
          <CapsuleOption
            key={c.id}
            label={c.label}
            stamp={categoryStampImage(c.id)}
            selected={categoryId === c.id}
            onSelect={() => setCategoryId(c.id)}
            style={capsuleStyle(c.id)}
            layout="form"
          >
            <span className="relative z-0 min-w-0 truncate text-left font-extrabold">
              {c.label}
            </span>
          </CapsuleOption>
        ))}
      </div>

      {spending.length > 1 && (
        <>
          <p className={`${label} mt-4`}>{tr('Pay from')}</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label={tr('Pay from')}>
            <button type="button" role="radio" aria-checked={!walletId} onClick={() => setWalletId('')} className={pill(!walletId)}>{tr('Last used')}</button>
            {spending.map((w) => (
              <button key={w.id} type="button" role="radio" aria-checked={walletId === w.id} onClick={() => setWalletId(w.id)} className={pill(walletId === w.id)}>{w.name}</button>
            ))}
          </div>
        </>
      )}

      {error && <p role="alert" className="mt-4 rounded-2xl bg-pebble p-3 text-center font-semibold">{error}</p>}
      <div className="mt-5 flex gap-2.5">
        <button type="button" onClick={onBack} className={grayButton}>{tr('Back')}</button>
        <button type="submit" className={mainButton}>{tr('Done')}</button>
      </div>
    </form>
  )
}

/** The editor pop-up. `startNew` opens straight on an empty form (from "Add a button"). */
export function PresetEditor({ onClose, startNew = false }: { onClose: () => void; startNew?: boolean }) {
  const { presets, savePresets, wallets, showToast } = useSession()
  const [draft, setDraft] = useState(presets.items)
  const [editing, setEditing] = useState<number | 'new' | null>(startNew ? 'new' : null)
  const [busy, setBusy] = useState(false)
  const [movingId, setMovingId] = useState<string | null>(null)
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const moveTimer = useRef<number | null>(null)

  useEffect(() => () => {
    if (moveTimer.current !== null) window.clearTimeout(moveTimer.current)
  }, [])

  /** Moves button `i` up (-1) or down (+1). */
  function move(i: number, by: -1 | 1) {
    if (i + by < 0 || i + by >= draft.length) return
    const next = [...draft]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    setDraft(next)
    animateMove(draft[i].id)
  }

  /** Moves a dragged button to its new position. */
  function moveTo(from: number, to: number) {
    if (from === to || from < 0 || from >= draft.length || to < 0 || to >= draft.length) return
    const next = [...draft]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setDraft(next)
    animateMove(item.id)
  }

  /** Animates the whole row after it changes position. */
  function animateMove(id: string) {
    setMovingId(id)
    if (moveTimer.current !== null) window.clearTimeout(moveTimer.current)
    moveTimer.current = window.setTimeout(() => setMovingId((current) => current === id ? null : current), MOVE_ANIMATION_MS)
  }

  /** Puts the finished form back into the draft list. */
  function done(p: Preset) {
    setDraft(editing === 'new' ? [...draft, p] : draft.map((x, i) => (i === editing ? p : x)))
    setEditing(null)
  }

  /** Saves the whole list, with Undo back to the old buttons. */
  async function save() {
    const before = presets
    setBusy(true)
    try {
      await savePresets({ ...presets, items: draft })
    } catch {
      setBusy(false)
      return showToast({ message: tr('Couldn’t save. Try again.') })
    }
    onClose()
    showToast({ message: tr('One-tap buttons saved'), undo: () => savePresets(before) })
  }

  // Both views return <Modal> at the top, so React keeps the same open <dialog> while switching.
  const preset = editing === null || editing === 'new' ? null : draft[editing]
  const title = editing === null ? tr('One-tap buttons') : preset ? tr('Edit {0}', preset.label) : tr('New one-tap button')
  if (editing !== null) {
    return (
      <Modal title={title} onClose={onClose} showClose={false}>
        <PresetForm key={String(editing)} preset={preset} onDone={done} onBack={() => (startNew && draft === presets.items ? onClose() : setEditing(null))} />
      </Modal>
    )
  }

  return (
    <Modal title={title} onClose={onClose} showClose={false} headerSpacing="mb-2">
      <p className="font-semibold text-muted">{tr('One tap logs the expense. Up to {0} buttons.', MAX_PRESETS)}</p>
      {draft.length ? (
        <ul className="mt-4 space-y-2">
          {draft.map((p, i) => (
            <li
              key={p.id}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move' }}
              onDrop={(e) => {
                e.preventDefault()
                const id = e.dataTransfer.getData('text/plain')
                const from = draft.findIndex((item) => item.id === id)
                if (from >= 0) moveTo(from, i)
                setDraggingId(null)
              }}
              className={`flex min-h-16 items-center gap-2 rounded-[22px] bg-page px-2 py-3 ${movingId === p.id ? 'animate-rise' : ''} ${draggingId === p.id ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', p.id)
                  setDraggingId(p.id)
                }}
                onDragEnd={() => setDraggingId(null)}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); move(i, -1) }
                  else if (e.key === 'ArrowDown' && i < draft.length - 1) { e.preventDefault(); move(i, 1) }
                }}
                aria-label={tr('Reorder {0}', p.label)}
                aria-keyshortcuts="ArrowUp ArrowDown"
                className="grid size-8 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted hover:bg-pebble active:cursor-grabbing"
              >
                <Icon name="grip-vertical" className="size-5" />
              </button>
              <div
                className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl"
                style={{ backgroundColor: CATEGORY_WASH[p.categoryId] ?? CATEGORY_WASH.other }}
              >
                {p.icon
                  ? <Icon name={p.icon} className="size-6 text-blue" />
                  : <CategoryIcon categoryId={p.categoryId} className={categoryImage(p.categoryId) ? 'size-full' : 'size-6'} />}
              </div>
              <button type="button" onClick={() => setEditing(i)} className="min-w-0 flex-1 rounded-xl py-1 text-left">
                <span className="block truncate text-[15px] leading-5 font-black">{p.label} {formatPeso(p.amountCentavos)}</span>
                <span className="block truncate text-sm leading-5 font-semibold text-muted">
                  {categoryLabel(p.categoryId)} · {wallets.find((w) => w.id === p.walletId)?.name ?? tr('Last used wallet')}
                </span>
              </button>
              <button type="button" onClick={() => setDraft(draft.filter((_, j) => j !== i))} aria-label={tr('Delete {0}', p.label)} className={iconButton}><Icon name="trash" className="size-5" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-3xl bg-page p-4 font-semibold text-muted">{tr('No buttons yet. Add what you buy most, like jeep fare.')}</p>
      )}
      <button
        type="button"
        onClick={() => setEditing('new')}
        disabled={draft.length >= MAX_PRESETS}
        className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-pebble-2 font-extrabold text-blue hover:bg-page disabled:text-muted disabled:opacity-60"
      >
        <Icon name="plus" className="size-5" /> {draft.length >= MAX_PRESETS ? tr('All {0} buttons used', MAX_PRESETS) : tr('Add a button')}
      </button>
      <div className="mt-5 flex gap-2.5">
        <button type="button" onClick={onClose} className={grayButton}>{tr('Cancel')}</button>
        <button type="button" onClick={save} disabled={busy} className={mainButton}>{tr('Save')}</button>
      </div>
    </Modal>
  )
}
