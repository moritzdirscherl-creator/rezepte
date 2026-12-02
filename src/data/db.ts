import Dexie, { type EntityTable } from 'dexie'
import type { Category, Recipe, RecipeImage } from './schema'
import { SEED_CATEGORIES } from './seed'

export interface MetaEntry {
  key: string
  value: unknown
}

export class RezepteDB extends Dexie {
  recipes!: EntityTable<Recipe, 'id'>
  images!: EntityTable<RecipeImage, 'id'>
  categories!: EntityTable<Category, 'id'>
  meta!: EntityTable<MetaEntry, 'key'>

  constructor(name = 'familien-rezepte') {
    super(name)
    this.version(1).stores({
      recipes: 'id, updatedAt, status, *categoryIds',
      images: 'id, recipeId',
      categories: 'id, group',
      meta: 'key',
    })
    this.on('populate', (tx) => {
      tx.table('categories').bulkAdd(SEED_CATEGORIES)
    })
  }
}

export const db = new RezepteDB()

export async function getMeta<T>(key: string): Promise<T | undefined> {
  return (await db.meta.get(key))?.value as T | undefined
}

export async function setMeta(key: string, value: unknown): Promise<void> {
  await db.meta.put({ key, value })
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false
    if (await navigator.storage.persisted()) return true
    return await navigator.storage.persist()
  } catch {
    return false
  }
}
