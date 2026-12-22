/*
 * PresetEditor.tsx · "Edit one-tap buttons" pop-up (opened from Home's One-tap add card).
 * List view: reorder (↑ ↓), edit, delete, add (up to 8). Form view: name, amount,
 * category, wallet ("Last used" or a fixed wallet).
 * Changes stay in a draft until Save, so Cancel / Esc throws them away; Save shows Undo.
 */
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type PointerEvent as ReactPointerEvent } from 'react'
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
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const dragBoundsRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const rowRefs = useRef(new Map<string, HTMLLIElement>())
  const previousPositions = useRef<Map<string, number> | null>(null)
  const moveFrame = useRef<number | null>(null)
  const dragFrame = useRef<number | null>(null)
  const settleFrame = useRef<number | null>(null)
  const settleTimer = useRef<number | null>(null)
  const dragOrder = useRef<Preset[] | null>(null)
  const settleRef = useRef<{ id: string; clone: HTMLLIElement; left: number; top: number } | null>(null)
  const dragRef = useRef<{
    id: string
    pointerId: number
    grabOffsetX: number
    grabOffsetY: number
    pointerX: number
    pointerY: number
    left: number
    top: number
    rowHeight: number
    slotTops: number[]
    slotCenters: number[]
    baseTops: Map<string, number>
    clone: HTMLLIElement
  } | null>(null)

  useEffect(() => () => {
    if (moveFrame.current !== null) window.cancelAnimationFrame(moveFrame.current)
    if (dragFrame.current !== null) window.cancelAnimationFrame(dragFrame.current)
    if (settleFrame.current !== null) window.cancelAnimationFrame(settleFrame.current)
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current)
    for (const clone of [dragRef.current?.clone, settleRef.current?.clone]) {
      if (!clone) continue
      if (clone.matches(':popover-open')) clone.hidePopover()
      clone.remove()
    }
  }, [])

  /** Captures the rows' current visual positions before the list is reordered. */
  function capturePositions() {
    previousPositions.current = new Map(
      [...rowRefs.current].map(([id, row]) => [id, row.getBoundingClientRect().top]),
    )
  }

  function finishDragSettle() {
    const settling = settleRef.current
    if (!settling) return
    if (settleTimer.current !== null) window.clearTimeout(settleTimer.current)
    if (settling.clone.matches(':popover-open')) settling.clone.hidePopover()
    settleTimer.current = null
    settling.clone.remove()
    const row = rowRefs.current.get(settling.id)
    if (row) {
      row.style.visibility = ''
      row.removeAttribute('aria-hidden')
      row.style.transitionProperty = ''
      row.style.transform = ''
    }
    settleRef.current = null
    setDraggingId(null)
  }

  useLayoutEffect(() => {
    const previous = previousPositions.current
    previousPositions.current = null
    if (!previous) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const settling = settleRef.current

    if (moveFrame.current !== null) window.cancelAnimationFrame(moveFrame.current)
    const movedRows: HTMLLIElement[] = []
    for (const [id, row] of rowRefs.current) {
      row.style.transitionProperty = 'none'
      row.style.transform = ''
      const rect = row.getBoundingClientRect()
      if (settling?.id === id) {
        row.style.visibility = 'hidden'
        continue
      }
      const oldTop = previous.get(id)
      if (oldTop === undefined) continue
      const offset = oldTop - rect.top
      if (offset && !reduceMotion) {
        row.style.transform = `translateY(${offset}px)`
        movedRows.push(row)
      } else {
        row.style.transitionProperty = ''
      }
    }

    if (movedRows.length) {
      movedRows[0].getBoundingClientRect()
      moveFrame.current = window.requestAnimationFrame(() => {
        for (const row of movedRows) {
          row.style.transitionProperty = ''
          row.style.transform = ''
        }
        moveFrame.current = null
      })
    }

    if (settling) {
      if (settleFrame.current !== null) window.cancelAnimationFrame(settleFrame.current)
      settleFrame.current = window.requestAnimationFrame(() => {
        settleFrame.current = null
        const row = rowRefs.current.get(settling.id)
        if (!row) return finishDragSettle()
        const rect = row.getBoundingClientRect()
        settling.clone.style.transitionProperty = reduceMotion ? 'none' : 'transform'
        settling.clone.style.transitionDuration = reduceMotion ? '0ms' : '220ms'
        settling.clone.style.transitionTimingFunction = 'cubic-bezier(0.2, 0.8, 0.2, 1)'
        settling.clone.style.transform = `translate3d(${rect.left - settling.left}px, ${rect.top - settling.top}px, 0)`
        settleTimer.current = window.setTimeout(finishDragSettle, reduceMotion ? 0 : 220)
      })
    }
  }, [draft])

  /** Swaps button `i` with its neighbor. */
  function move(i: number, by: -1 | 1) {
    if (i + by < 0 || i + by >= draft.length) return
    capturePositions()
    const next = [...draft]
    ;[next[i], next[i + by]] = [next[i + by], next[i]]
    setDraft(next)
  }

  /** Keeps a floating copy under the pointer and previews swaps without rerendering. */
  function updateDrag() {
    const dragging = dragRef.current
    const order = dragOrder.current
    const list = listRef.current
    if (!dragging || !order || !list) return
    const listRect = list.getBoundingClientRect()
    const boundsRect = dragBoundsRef.current?.getBoundingClientRect()
    if (!boundsRect) return
    const left = Math.min(
      Math.max(dragging.pointerX - dragging.grabOffsetX, boundsRect.left),
      Math.max(boundsRect.left, boundsRect.right - dragging.clone.offsetWidth),
    )
    const top = Math.min(
      Math.max(dragging.pointerY - dragging.grabOffsetY, boundsRect.top),
      Math.max(boundsRect.top, boundsRect.bottom - dragging.rowHeight),
    )
    dragging.clone.style.transform = `translate3d(${left - dragging.left}px, ${top - dragging.top}px, 0)`
    const centerY = top - listRect.top + dragging.rowHeight / 2
    const from = order.findIndex((item) => item.id === dragging.id)
    if (from < 0) return
    let to = from
    if (top <= boundsRect.top + 1) {
      to = 0
    } else if (top >= boundsRect.bottom - dragging.rowHeight - 1) {
      to = order.length - 1
    } else {
      while (to > 0 && centerY <= dragging.slotCenters[to - 1]) to--
      while (to < order.length - 1 && centerY >= dragging.slotCenters[to + 1]) to++
    }
    if (from === to) return

    for (let index = from; index < to; index++) {
      ;[order[index], order[index + 1]] = [order[index + 1], order[index]]
    }
    for (let index = from; index > to; index--) {
      ;[order[index], order[index - 1]] = [order[index - 1], order[index]]
    }
    order.forEach((item, index) => {
      const row = rowRefs.current.get(item.id)
      const baseTop = dragging.baseTops.get(item.id)
      if (!row || baseTop === undefined || item.id === dragging.id) return
      row.style.transform = `translateY(${dragging.slotTops[index] - baseTop}px)`
    })
  }

  function dragPointer(e: ReactPointerEvent<HTMLButtonElement>) {
    const dragging = dragRef.current
    if (!dragging || dragging.pointerId !== e.pointerId) return
    dragging.pointerX = e.clientX
    dragging.pointerY = e.clientY
    if (dragFrame.current !== null) return
    dragFrame.current = window.requestAnimationFrame(() => {
      dragFrame.current = null
      updateDrag()
    })
  }

  function finishDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const dragging = dragRef.current
    if (!dragging || dragging.pointerId !== e.pointerId) return
    dragging.pointerX = e.clientX
    dragging.pointerY = e.clientY
    if (dragFrame.current !== null) {
      window.cancelAnimationFrame(dragFrame.current)
      dragFrame.current = null
    }
    updateDrag()
    const next = dragOrder.current
    const row = rowRefs.current.get(dragging.id)
    if (!next || !row) return
    capturePositions()
    settleRef.current = { id: dragging.id, clone: dragging.clone, left: dragging.left, top: dragging.top }
    dragRef.current = null
    dragOrder.current = null
    setDraft(next)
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
      <div ref={dragBoundsRef}>
        <p className="font-semibold text-muted">{tr('One tap logs the expense. Up to {0} buttons.', MAX_PRESETS)}</p>
        {draft.length ? (
          <ul ref={listRef} className="relative mt-4 space-y-2">
          {draft.map((p, i) => (
            <li
              key={p.id}
              ref={(row) => {
                if (row) rowRefs.current.set(p.id, row)
                else rowRefs.current.delete(p.id)
              }}
              className={`relative flex min-h-16 items-center gap-2 rounded-[22px] bg-page px-2 py-3 transition-transform duration-[220ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${draggingId === p.id ? 'z-20 shadow-lg' : ''}`}
            >
              <button
                type="button"
                onPointerDown={(e) => {
                  if (!e.isPrimary || e.button !== 0 || settleRef.current) return
                  const row = rowRefs.current.get(p.id)
                  const list = listRef.current
                  if (!row || !list) return
                  const rect = row.getBoundingClientRect()
                  const clone = row.cloneNode(true) as HTMLLIElement
                  clone.removeAttribute('id')
                  clone.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'))
                  clone.setAttribute('aria-hidden', 'true')
                  clone.setAttribute('inert', '')
                  clone.setAttribute('popover', 'manual')
                  clone.classList.add('z-20', 'shadow-lg')
                  Object.assign(clone.style, {
                    position: 'fixed',
                    inset: 'auto',
                    left: `${rect.left}px`,
                    top: `${rect.top}px`,
                    right: 'auto',
                    bottom: 'auto',
                    width: `${rect.width}px`,
                    height: `${rect.height}px`,
                    maxWidth: 'none',
                    margin: '0',
                    boxSizing: 'border-box',
                    zIndex: '10000',
                    pointerEvents: 'none',
                    transitionProperty: 'none',
                    transform: 'translate3d(0, 0, 0)',
                    willChange: 'transform',
                  })
                  e.currentTarget.setPointerCapture(e.pointerId)
                  document.body.appendChild(clone)
                  clone.showPopover()
                  const slotTops = draft.map((item) => rowRefs.current.get(item.id)?.offsetTop ?? 0)
                  const slotCenters = draft.map((item) => {
                    const slot = rowRefs.current.get(item.id)
                    return slot ? slot.offsetTop + slot.offsetHeight / 2 : Number.POSITIVE_INFINITY
                  })
                  const baseTops = new Map(draft.map((item) => [item.id, rowRefs.current.get(item.id)?.offsetTop ?? 0]))
                  dragRef.current = {
                    id: p.id,
                    pointerId: e.pointerId,
                    grabOffsetX: e.clientX - rect.left,
                    grabOffsetY: e.clientY - rect.top,
                    pointerX: e.clientX,
                    pointerY: e.clientY,
                    left: rect.left,
                    top: rect.top,
                    rowHeight: rect.height,
                    slotTops,
                    slotCenters,
                    baseTops,
                    clone,
                  }
                  dragOrder.current = [...draft]
                  row.style.visibility = 'hidden'
                  row.setAttribute('aria-hidden', 'true')
                  setDraggingId(p.id)
                }}
                onPointerMove={dragPointer}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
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
      </div>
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
