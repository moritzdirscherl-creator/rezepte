import { strFromU8, strToU8, unzip, zip, type Unzipped, type Zippable } from 'fflate'
import { db, setMeta } from './db'
import { slugify } from './seed'
import type { Category, ExportData, ExportImage, Recipe, RecipeImage } from './schema'
import { EXPORT_FORMAT, EXPORT_VERSION, ExportSchema } from './schema'

const MANIFEST = 'rezepte.json'

function zipAsync(files: Zippable): Promise<Uint8Array> {
  return new Promise((resolve, reject) => zip(files, (err, data) => (err ? reject(err) : resolve(data))))
}

function unzipAsync(data: Uint8Array): Promise<Unzipped> {
  return new Promise((resolve, reject) => unzip(data, (err, files) => (err ? reject(err) : resolve(files))))
}

async function blobToU8(blob: Blob): Promise<Uint8Array> {
  return new Uint8Array(await blob.arrayBuffer())
}

function extensionFor(blob: Blob): string {
  if (blob.type === 'image/png') return 'png'
  if (blob.type === 'image/webp') return 'webp'
  return 'jpg'
}

function mimeFor(path: string): string {
  if (path.endsWith('.png')) return 'image/png'
  if (path.endsWith('.webp')) return 'image/webp'
  return 'image/jpeg'
}

/**
 * Erstellt eine ZIP-Datei mit allen (oder ausgewählten) Rezepten, Kategorien und Bildern.
 * Aufbau: rezepte.json + bilder/<id>.jpg + bilder/<id>-klein.jpg
 */
export async function exportZip(recipeIds?: string[]): Promise<Blob> {
  const recipes = recipeIds ? (await db.recipes.bulkGet(recipeIds)).filter((r): r is Recipe => !!r) : await db.recipes.toArray()
  const ids = new Set(recipes.map((r) => r.id))
  const images = (await db.images.toArray()).filter((i) => ids.has(i.recipeId))
  const categories = await db.categories.toArray()

  const files: Zippable = {}
  const imageMeta: ExportImage[] = []
  for (const img of images) {
    const file = `bilder/${img.id}.${extensionFor(img.blob)}`
    const thumbFile = `bilder/${img.id}-klein.${extensionFor(img.thumb)}`
    // Bilder sind schon komprimiert – nicht noch einmal packen.
    files[file] = [await blobToU8(img.blob), { level: 0 }]
    files[thumbFile] = [await blobToU8(img.thumb), { level: 0 }]
    imageMeta.push({
      id: img.id,
      recipeId: img.recipeId,
      kind: img.kind,
      width: img.width,
      height: img.height,
      position: img.position,
      file,
      thumbFile,
    })
  }

  const data: ExportData = {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    recipes,
    categories,
    images: imageMeta,
  }
  files[MANIFEST] = strToU8(JSON.stringify(data, null, 2))
  const zipped = await zipAsync(files)
  if (!recipeIds) await setMeta('lastBackupAt', data.exportedAt)
  return new Blob([zipped as Uint8Array<ArrayBuffer>], { type: 'application/zip' })
}

export function backupFileName(recipe?: Recipe): string {
  const date = new Date().toISOString().slice(0, 10)
  return recipe ? `rezept-${slugify(recipe.title) || 'ohne-titel'}-${date}.zip` : `familien-rezepte-${date}.zip`
}

export interface ImportResult {
  added: number
  updated: number
  skipped: number
  categoriesAdded: number
}

/**
 * Liest eine Sicherungsdatei ein und führt sie mit den vorhandenen Daten zusammen:
 * neue Rezepte kommen dazu, vorhandene werden nur ersetzt, wenn die Datei eine neuere Fassung hat.
 */
export async function importZip(file: Blob): Promise<ImportResult> {
  let files: Unzipped
  try {
    files = await unzipAsync(await blobToU8(file))
  } catch {
    throw new Error('Die Datei ist keine gültige Sicherung (kein ZIP).')
  }
  const manifest = files[MANIFEST]
  if (!manifest) throw new Error('In der ZIP-Datei fehlt rezepte.json – ist das eine Sicherung dieser App?')
  const parsed = ExportSchema.safeParse(JSON.parse(strFromU8(manifest)))
  if (!parsed.success) throw new Error('Die Sicherung hat ein unbekanntes Format.')
  const data = parsed.data

  const result: ImportResult = { added: 0, updated: 0, skipped: 0, categoriesAdded: 0 }

  await db.transaction('rw', db.recipes, db.images, db.categories, async () => {
    // Kategorien: gleiche ID oder gleicher Name in gleicher Gruppe → zusammenlegen
    const local = await db.categories.toArray()
    const idMap = new Map<string, string>()
    for (const cat of data.categories) {
      const match =
        local.find((c) => c.id === cat.id) ??
        local.find((c) => c.group === cat.group && c.name.toLowerCase() === cat.name.toLowerCase())
      if (match) {
        idMap.set(cat.id, match.id)
      } else {
        const added: Category = { ...cat }
        await db.categories.add(added)
        local.push(added)
        idMap.set(cat.id, cat.id)
        result.categoriesAdded++
      }
    }

    for (const recipe of data.recipes) {
      const existing = await db.recipes.get(recipe.id)
      if (existing && existing.updatedAt >= recipe.updatedAt) {
        result.skipped++
        continue
      }
      const images: RecipeImage[] = []
      for (const meta of data.images.filter((i) => i.recipeId === recipe.id)) {
        const blob = files[meta.file]
        const thumb = files[meta.thumbFile]
        if (!blob || !thumb) continue
        images.push({
          id: meta.id,
          recipeId: meta.recipeId,
          kind: meta.kind,
          width: meta.width,
          height: meta.height,
          position: meta.position,
          blob: new Blob([blob as Uint8Array<ArrayBuffer>], { type: mimeFor(meta.file) }),
          thumb: new Blob([thumb as Uint8Array<ArrayBuffer>], { type: mimeFor(meta.thumbFile) }),
        })
      }
      await db.images.where('recipeId').equals(recipe.id).delete()
      await db.images.bulkPut(images)
      await db.recipes.put({
        ...recipe,
        categoryIds: [...new Set(recipe.categoryIds.map((id) => idMap.get(id) ?? id))],
        coverImageId: images.some((i) => i.id === recipe.coverImageId) ? recipe.coverImageId : images[0]?.id,
      })
      if (existing) result.updated++
      else result.added++
    }
  })
  return result
}
