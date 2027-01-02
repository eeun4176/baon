/*
 * LimitForm.tsx · Add to Plan → Limit: how much one category may use until the next baon. A reminder, never a block.
 * The category buttons are the ones in Add, most used first. "Other" can't get a limit (it's a mix); under More the
 * student can add their own category ("Milk tea"), which then shows up in Add too, or remove one.
 */
import { useState } from 'react'
import { byMostUsed, categoryLabel, categoryStampImage, LEGACY_CATEGORIES, MAX_OWN, OWN_NAME_MAX, type OwnCategory } from '../add/categories.ts'
import { MoreButton } from '../add/EntryFields.tsx'
import { EntryForm } from '../add/EntryForm.tsx'
import { centavosToText } from '../add/keypad.ts'
import { formatPeso } from '../ledger/money.ts'
import { useSession } from '../session.ts'
import { capsuleStyle } from '../ui/capsule.ts'
import { CapsuleOption } from '../ui/CategoryCapsule.tsx'
import { Icon } from '../ui/kit.tsx'
import type { PlanFrame } from './AddToPlan.tsx'
import { spentThisCycle, type Limits } from './limits.ts'
import { Hint, QuietButton, TextField } from './PlanFields.tsx'
import { tr } from '../i18n/i18n.ts'

/** The limits without one category's. */
function without(limits: Limits, categoryId: string): Limits {
  const copy = { ...limits }
  delete copy[categoryId]
  return copy
}

/** The form. `categoryId`: the limit to change. */
export function LimitForm({ categoryId, frame }: { categoryId?: string; frame: PlanFrame }) {
  const { limits, ownCategories, transactions, saveLimits, saveOwnCategories } = useSession()
  const [picked, setPicked] = useState(categoryId ?? '')
  const [more, setMore] = useState(false)
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false) // the student's new category is being saved
  const [filled, setFilled] = useState('') // the amount the last pick filled in
  const { setError, save } = frame
  const { text, value, setText } = frame.amount
  const centavos = frame.amount.centavos ?? 0
  const all = [...byMostUsed(transactions).filter((c) => c.id !== 'other'), ...LEGACY_CATEGORIES.filter((c) => c.id in limits)]
  const shown = more ? all : all.slice(0, 5)

  /** Picks a category. One with a limit fills in its amount, but never over one the student typed. */
  function pick(id: string) {
    if (!value || text === filled) {
      const saved = limits[id] ? centavosToText(limits[id]) : ''
      setText(saved)
      setFilled(saved)
    }
    setPicked(id)
    setError('')
  }

  /** Adds the typed category and picks it (or brings back a removed one with the same name, so its old entries match). */
  async function addOwn() {
    const label = newName.trim().replace(/\s+/g, ' ')
    const same = (other: string) => other.toLowerCase() === label.toLowerCase()
    if (!label) return setError(tr('Type a name for your category.'))
    if (all.some((c) => same(c.label)) || same(tr('Other'))) return setError(tr('You already have “{0}”.', label))
    if (ownCategories.filter((c) => !c.removed).length >= MAX_OWN) return setError(tr('You can add up to {0} of your own categories.', MAX_OWN))
    const old = ownCategories.find((c) => c.removed && same(c.label))
    const added: OwnCategory = { id: old?.id ?? `own-${crypto.randomUUID()}`, label }
    setAdding(true)
    try {
      await saveOwnCategories(old ? ownCategories.map((c) => (c === old ? added : c)) : [...ownCategories, added])
      pick(added.id)
      setNewName('')
    } catch {
      setError(tr('Couldn’t save. Try again.'))
    }
    setAdding(false)
  }

  /** Removes one of the student's own categories and its limit (kept as "removed" so old entries keep its name). */
  const removeOwn = (id: string) => save(
    async () => {
      await saveOwnCategories(ownCategories.map((c) => (c.id === id ? { ...c, removed: true } : c)))
      if (id in limits) await saveLimits(without(limits, id)) // last: if this fails, the limit is still there to try again
    },
    tr('{0} removed', categoryLabel(id)),
    async () => { await saveOwnCategories(ownCategories); await saveLimits(limits) },
  )

  /** Checks the form, then saves the limit. */
  function submit() {
    if (newName.trim()) return addOwn() // typed a name but didn't tap Add
    if (!centavos) return setError(tr('Enter an amount first.'))
    if (!picked) return setError(tr('Pick a category first.'))
    return save(() => saveLimits({ ...limits, [picked]: centavos }), tr('{0} limit set', categoryLabel(picked)), () => saveLimits(limits))
  }

  return (
    <EntryForm {...frame} question={tr('Limit until next baon')} onSubmit={submit} action={categoryId ? tr('Save') : tr('Set limit')} ready={!!picked && !!centavos && !adding}
      onDelete={categoryId ? () => save(() => saveLimits(without(limits, categoryId)), tr('{0} limit deleted', categoryLabel(categoryId)), () => saveLimits(limits)) : undefined}>
      {!categoryId && (
        <div className="flex flex-col gap-2">
          <div role="radiogroup" aria-label={tr('Category')} className="grid grid-cols-3 gap-2">
            {shown.map((c) => <CapsuleOption key={c.id} label={c.label} stamp={categoryStampImage(c.id)} selected={picked === c.id} onSelect={() => pick(c.id)} style={capsuleStyle(c.id)} />)}
            {!more && <MoreButton onClick={() => setMore(true)} />}
          </div>
          {more && (
            <div className="mt-1 flex items-end gap-2">
              <TextField label={tr('Add your own category')} value={newName} onChange={(v) => { setNewName(v); setError('') }} maxLength={OWN_NAME_MAX} placeholder={tr('e.g. Milk tea')} />
              <button type="button" onClick={addOwn} disabled={adding} className="flex h-12 shrink-0 items-center gap-1.5 sm:h-[3.375rem] rounded-[1.125rem] bg-pebble px-4 font-extrabold hover:bg-pebble-2 disabled:opacity-40">
                <Icon name="plus" className="size-4.5" /> {tr('Add')}</button>
            </div>
          )}
        </div>
      )}
      {picked && <Hint>{tr('{0} spent since your last baon', formatPeso(Math.max(0, spentThisCycle(transactions).get(picked) ?? 0)))}</Hint>}
      {!categoryId && picked.startsWith('own-') && <QuietButton danger text={tr('Remove “{0}”', categoryLabel(picked))} onClick={() => removeOwn(picked)} />}
    </EntryForm>
  )
}
