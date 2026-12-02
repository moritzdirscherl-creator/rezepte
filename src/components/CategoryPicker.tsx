import { useState } from 'react'
import { addCategory } from '../data/categories'
import type { Category, CategoryGroup } from '../data/schema'
import { CATEGORY_GROUP_LABELS, CATEGORY_GROUPS } from '../data/schema'
import { CheckIcon, PlusIcon } from './icons'

interface Props {
  categories: Category[]
  selected: string[]
  onChange: (ids: string[]) => void
  /** Im Editor: neue Kategorien direkt anlegen */
  allowAdd?: boolean
}

export function CategoryPicker({ categories, selected, onChange, allowAdd = false }: Props) {
  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])

  return (
    <div className="space-y-3">
      {CATEGORY_GROUPS.map((group) => {
        const items = categories.filter((c) => c.group === group)
        return (
          <fieldset key={group}>
            <legend className="label">{CATEGORY_GROUP_LABELS[group]}</legend>
            <div className="flex flex-wrap gap-2">
              {items.map((c) => {
                const active = selected.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`chip ${active ? 'chip-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggle(c.id)}
                  >
                    {active && <CheckIcon size={14} />}
                    {c.name}
                  </button>
                )
              })}
              {allowAdd && <AddCategory group={group} onAdded={(c) => onChange([...selected, c.id])} />}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}

function AddCategory({ group, onAdded }: { group: CategoryGroup; onAdded: (c: Category) => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  if (!open)
    return (
      <button type="button" className="chip border-dashed text-muted" onClick={() => setOpen(true)}>
        <PlusIcon size={14} /> neu
      </button>
    )
  const submit = async () => {
    if (name.trim()) onAdded(await addCategory(name, group))
    setName('')
    setOpen(false)
  }
  return (
    <span className="inline-flex items-center gap-1">
      <input
        autoFocus
        className="h-9 w-40 py-1 text-sm"
        value={name}
        placeholder="Name"
        aria-label={`Neue Kategorie in ${CATEGORY_GROUP_LABELS[group]}`}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            void submit()
          }
          if (e.key === 'Escape') setOpen(false)
        }}
      />
      <button type="button" className="chip" onClick={() => void submit()}>
        OK
      </button>
    </span>
  )
}
