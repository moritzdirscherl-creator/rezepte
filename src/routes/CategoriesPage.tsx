import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckIcon, PencilIcon, PlusIcon, TrashIcon } from '../components/icons'
import { PageHeader, Spinner } from '../components/ui'
import { addCategory, deleteCategory, renameCategory, useCategories } from '../data/categories'
import { useRecipes } from '../data/recipes'
import type { Category, CategoryGroup } from '../data/schema'
import { CATEGORY_GROUP_LABELS, CATEGORY_GROUPS } from '../data/schema'

export function CategoriesPage() {
  const categories = useCategories()
  const recipes = useRecipes()
  const counts = useMemo(() => {
    const map = new Map<string, number>()
    for (const r of recipes ?? []) for (const id of r.categoryIds) map.set(id, (map.get(id) ?? 0) + 1)
    return map
  }, [recipes])

  if (!categories) return <Spinner />

  return (
    <div>
      <PageHeader title="Kategorien" subtitle="Ordnen nach Gang, Anlass, Saison – und von wem das Rezept stammt." />
      <div className="grid gap-4 md:grid-cols-2">
        {CATEGORY_GROUPS.map((group) => (
          <GroupCard
            key={group}
            group={group}
            categories={categories.filter((c) => c.group === group)}
            counts={counts}
          />
        ))}
      </div>
    </div>
  )
}

function GroupCard({
  group,
  categories,
  counts,
}: {
  group: CategoryGroup
  categories: Category[]
  counts: Map<string, number>
}) {
  const [name, setName] = useState('')
  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await addCategory(name, group)
    setName('')
  }
  return (
    <section className="card p-4">
      <h2 className="mb-2 text-xl">{CATEGORY_GROUP_LABELS[group]}</h2>
      <ul className="divide-y divide-line">
        {categories.map((c) => (
          <CategoryRow key={c.id} category={c} count={counts.get(c.id) ?? 0} />
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-2">
        <input
          className="min-w-0 flex-1"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Neue Kategorie"
          aria-label={`Neue Kategorie in ${CATEGORY_GROUP_LABELS[group]}`}
        />
        <button type="submit" className="btn-secondary" disabled={!name.trim()}>
          <PlusIcon /> Hinzufügen
        </button>
      </form>
    </section>
  )
}

function CategoryRow({ category, count }: { category: Category; count: number }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(category.name)
  const save = async () => {
    if (name.trim() && name.trim() !== category.name) await renameCategory(category.id, name)
    setEditing(false)
  }
  const remove = async () => {
    const msg =
      count > 0
        ? `„${category.name}“ löschen? Die Kategorie wird aus ${count} Rezept(en) entfernt.`
        : `„${category.name}“ löschen?`
    if (window.confirm(msg)) await deleteCategory(category.id)
  }
  return (
    <li className="flex items-center gap-2 py-1.5">
      {editing ? (
        <>
          <input
            autoFocus
            className="min-w-0 flex-1 py-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void save()
              if (e.key === 'Escape') setEditing(false)
            }}
            aria-label="Neuer Name"
          />
          <button type="button" className="btn-ghost min-h-9 px-2" onClick={() => void save()} aria-label="Speichern">
            <CheckIcon size={18} />
          </button>
        </>
      ) : (
        <>
          <Link to={`/?kat=${category.id}`} className="flex-1 hover:underline">
            {category.name}
          </Link>
          <span className="text-sm text-muted tabular-nums">{count}</span>
          <button
            type="button"
            className="btn-ghost min-h-9 px-2 text-muted"
            onClick={() => setEditing(true)}
            aria-label={`${category.name} umbenennen`}
          >
            <PencilIcon size={16} />
          </button>
          <button
            type="button"
            className="btn-ghost min-h-9 px-2 text-red-800"
            onClick={() => void remove()}
            aria-label={`${category.name} löschen`}
          >
            <TrashIcon size={16} />
          </button>
        </>
      )}
    </li>
  )
}
