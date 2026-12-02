// @vitest-environment node
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addCategory, deleteCategory } from './categories'
import { exportZip, importZip } from './backup'
import { db, getMeta } from './db'
import { deleteRecipe, saveRecipe } from './recipes'
import { emptyRecipeFields } from './schema'
import { SEED_CATEGORIES } from './seed'

const jpeg = (text: string) => new Blob([text], { type: 'image/jpeg' })

async function reset() {
  await db.delete()
  await db.open()
}

describe('Datenschicht', () => {
  beforeEach(reset)

  it('legt Standard-Kategorien an', async () => {
    expect(await db.categories.count()).toBe(SEED_CATEGORIES.length)
    expect(await db.categories.get('von-papa')).toMatchObject({ name: 'Papa', group: 'von' })
  })

  it('speichert Rezept mit Bildern, wählt Titelbild und löscht wieder', async () => {
    const id = await saveRecipe({
      fields: { ...emptyRecipeFields(), title: 'Test', categoryIds: ['von-papa'] },
      images: [
        { id: 'zettel', kind: 'original', blob: jpeg('z'), thumb: jpeg('zk'), width: 10, height: 20 },
        { id: 'foto', kind: 'foto', blob: jpeg('f'), thumb: jpeg('fk'), width: 10, height: 20 },
      ],
    })
    const recipe = await db.recipes.get(id)
    expect(recipe?.coverImageId).toBe('foto')
    expect(await db.images.where('recipeId').equals(id).count()).toBe(2)

    // Bild entfernen
    await saveRecipe({
      id,
      fields: recipe!,
      images: [{ id: 'zettel', kind: 'original', blob: jpeg('z'), thumb: jpeg('zk'), width: 10, height: 20 }],
    })
    expect(await db.images.where('recipeId').equals(id).count()).toBe(1)
    expect((await db.recipes.get(id))?.coverImageId).toBe('zettel')
    expect((await db.recipes.get(id))?.createdAt).toBe(recipe!.createdAt)

    await deleteRecipe(id)
    expect(await db.recipes.count()).toBe(0)
    expect(await db.images.count()).toBe(0)
  })

  it('entfernt gelöschte Kategorien aus Rezepten', async () => {
    const cat = await addCategory('Sonntagsessen', 'anlass')
    expect(await addCategory('sonntagsessen', 'anlass')).toEqual(cat)
    const id = await saveRecipe({ fields: { ...emptyRecipeFields(), title: 'X', categoryIds: [cat.id, 'von-oma'] }, images: [] })
    await deleteCategory(cat.id)
    expect((await db.recipes.get(id))?.categoryIds).toEqual(['von-oma'])
  })
})

describe('Sicherung', () => {
  beforeEach(reset)

  it('Export → alles löschen → Import stellt alles wieder her', async () => {
    const cat = await addCategory('Meine Kategorie', 'gang')
    const id = await saveRecipe({
      fields: { ...emptyRecipeFields(), title: 'Gulasch', categoryIds: [cat.id], notes: 'Papas Tipp' },
      images: [{ id: 'img1', kind: 'original', blob: jpeg('bild-inhalt'), thumb: jpeg('klein'), width: 3, height: 4 }],
    })
    const zip = await exportZip()
    expect(await getMeta('lastBackupAt')).toBeTypeOf('string')

    await reset()
    const result = await importZip(zip)
    expect(result).toEqual({ added: 1, updated: 0, skipped: 0, categoriesAdded: 1 })
    const recipe = await db.recipes.get(id)
    expect(recipe?.title).toBe('Gulasch')
    expect(recipe?.categoryIds).toEqual([cat.id])
    const img = await db.images.get('img1')
    expect(await img?.blob.text()).toBe('bild-inhalt')
    expect(img?.blob.type).toBe('image/jpeg')

    // Zweiter Import ändert nichts
    expect(await importZip(zip)).toMatchObject({ added: 0, skipped: 1 })
  })

  it('führt gleichnamige Kategorien verschiedener Geräte zusammen', async () => {
    const cat = await addCategory('Brunch', 'anlass')
    await saveRecipe({ fields: { ...emptyRecipeFields(), title: 'Rührei', categoryIds: [cat.id] }, images: [] })
    const zip = await exportZip()
    await reset()
    const localCat = await addCategory('brunch', 'anlass') // andere ID auf dem anderen Gerät
    const result = await importZip(zip)
    expect(result.categoriesAdded).toBe(0)
    const [recipe] = await db.recipes.toArray()
    expect(recipe.categoryIds).toEqual([localCat.id])
  })

  it('lehnt fremde Dateien ab', async () => {
    await expect(importZip(new Blob(['kein zip']))).rejects.toThrow(/kein ZIP/)
  })
})
