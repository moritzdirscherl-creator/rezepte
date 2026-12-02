import type { ImageDraft } from '../data/recipes'
import type { ImageKind } from '../data/schema'
import { newId } from '../data/schema'

async function imageSize(blob: Blob): Promise<{ width: number; height: number }> {
  try {
    const bitmap = await createImageBitmap(blob)
    const size = { width: bitmap.width, height: bitmap.height }
    bitmap.close()
    return size
  } catch {
    return { width: 0, height: 0 }
  }
}

/**
 * Verkleinert ein Foto (lange Kante max. 2400 px, gut lesbar für Zettel) und erzeugt ein Vorschaubild.
 * Beim Neu-Kodieren fallen EXIF-Daten wie der GPS-Standort weg.
 * Ohne Web-Worker, damit keine Bibliothek aus dem Internet nachgeladen wird.
 */
export async function processImage(file: Blob, kind: ImageKind): Promise<ImageDraft> {
  // Erst laden, wenn wirklich ein Bild verarbeitet wird (hält den Start der App schlank).
  const { default: imageCompression } = await import('browser-image-compression')
  const input =
    file instanceof File ? file : new File([file], 'bild.jpg', { type: file.type || 'image/jpeg' })
  const blob = await imageCompression(input, {
    maxWidthOrHeight: 2400,
    maxSizeMB: 1.5,
    initialQuality: 0.85,
    fileType: 'image/jpeg',
    useWebWorker: false,
  })
  const thumb = await imageCompression(input, {
    maxWidthOrHeight: 480,
    maxSizeMB: 0.12,
    initialQuality: 0.8,
    fileType: 'image/jpeg',
    useWebWorker: false,
  })
  const { width, height } = await imageSize(blob)
  return { id: newId(), kind, blob, thumb, width, height }
}

export async function processImages(files: FileList | File[], kind: ImageKind): Promise<ImageDraft[]> {
  const out: ImageDraft[] = []
  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) continue
    out.push(await processImage(file, kind))
  }
  return out
}
