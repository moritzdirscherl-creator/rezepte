import { useLiveQuery } from 'dexie-react-hooks'
import { db, requestPersistence } from './db'
import type { ImageKind, Recipe, RecipeFields, RecipeImage } from './schema'
import { newId } from './schema'

/** Bild im Editor: schon gespeichert oder neu hinzugefügt. */
export interface ImageDraft {
  id: string
  kind: ImageKind
  blob: Blob
  thumb: Blob
  width: number
  height: number
}

export function useRecipes(): Recipe[] | undefined {
  return useLiveQuery(() => db.recipes.toArray(), [])
}

export function useRecipe(id: string | undefined): Recipe | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.recipes.get(id)) ?? null) : null), [id])
}

export function useRecipeImages(recipeId: string | undefined): RecipeImage[] | undefined {
  return useLiveQuery(
    async () => (recipeId ? db.images.where('recipeId').equals(recipeId).sortBy('position') : []),
    [recipeId],
  )
}

export function useImage(imageId: string | undefined): RecipeImage | undefined {
  return useLiveQuery(async () => (imageId ? db.images.get(imageId) : undefined), [imageId])
}

function chooseCover(images: ImageDraft[], wanted?: string): string | undefined {
  if (wanted && images.some((i) => i.id === wanted)) return wanted
  return (images.find((i) => i.kind === 'foto') ?? images[0])?.id
}

export interface SaveRecipeInput {
  id?: string
  fields: RecipeFields
  images: ImageDraft[]
  coverImageId?: string
}

/** Speichert Rezept und Bilder in einem Rutsch. Gibt die ID zurück. */
export async function saveRecipe(input: SaveRecipeInput): Promise<string> {
  const id = input.id ?? newId()
  const now = new Date().toISOString()
  await db.transaction('rw', db.recipes, db.images, async () => {
    const existing = await db.recipes.get(id)
    const keep = new Set(input.images.map((i) => i.id))
    const old = await db.images.where('recipeId').equals(id).primaryKeys()
    await db.images.bulkDelete(old.filter((k) => !keep.has(k)))
    await db.images.bulkPut(
      input.images.map((img, position) => ({
        id: img.id,
        recipeId: id,
        kind: img.kind,
        blob: img.blob,
        thumb: img.thumb,
        width: img.width,
        height: img.height,
        position,
      })),
    )
    const recipe: Recipe = {
      ...input.fields,
      title: input.fields.title.trim() || 'Ohne Titel',
      id,
      coverImageId: chooseCover(input.images, input.coverImageId),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    }
    await db.recipes.put(recipe)
  })
  void requestPersistence()
  return id
}

export async function deleteRecipe(id: string): Promise<void> {
  await db.transaction('rw', db.recipes, db.images, async () => {
    await db.images.where('recipeId').equals(id).delete()
    await db.recipes.delete(id)
  })
}

/** Status ändern, ohne das ganze Rezept neu zu speichern. */
export async function setRecipeStatus(id: string, status: Recipe['status']): Promise<void> {
  await db.recipes.update(id, { status, updatedAt: new Date().toISOString() })
}
