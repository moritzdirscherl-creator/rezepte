import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import type { Category, CategoryGroup } from './schema'
import { CATEGORY_GROUPS, newId } from './schema'

export function sortCategories(list: Category[]): Category[] {
  return [...list].sort(
    (a, b) =>
      CATEGORY_GROUPS.indexOf(a.group) - CATEGORY_GROUPS.indexOf(b.group) ||
      a.sort - b.sort ||
      a.name.localeCompare(b.name, 'de'),
  )
}

export function useCategories(): Category[] | undefined {
  return useLiveQuery(async () => sortCategories(await db.categories.toArray()), [])
}

export async function addCategory(name: string, group: CategoryGroup): Promise<Category> {
  const trimmed = name.trim()
  const existing = await db.categories.where('group').equals(group).toArray()
  const duplicate = existing.find((c) => c.name.toLowerCase() === trimmed.toLowerCase())
  if (duplicate) return duplicate
  const category: Category = {
    id: newId(),
    name: trimmed,
    group,
    sort: Math.max(0, ...existing.map((c) => c.sort)) + 10,
  }
  await db.categories.add(category)
  return category
}

export async function renameCategory(id: string, name: string): Promise<void> {
  await db.categories.update(id, { name: name.trim() })
}

/** Löscht die Kategorie und entfernt sie aus allen Rezepten. */
export async function deleteCategory(id: string): Promise<void> {
  await db.transaction('rw', db.categories, db.recipes, async () => {
    await db.recipes
      .where('categoryIds')
      .equals(id)
      .modify((r) => {
        r.categoryIds = r.categoryIds.filter((c) => c !== id)
      })
    await db.categories.delete(id)
  })
}
