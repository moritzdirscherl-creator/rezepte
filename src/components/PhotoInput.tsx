import { useRef, useState } from 'react'
import type { ImageDraft } from '../data/recipes'
import type { ImageKind } from '../data/schema'
import { processImages } from '../lib/images'
import { CameraIcon, PhotosIcon } from './icons'

interface Props {
  kind: ImageKind
  onAdded: (images: ImageDraft[]) => void
  cameraLabel?: string
  galleryLabel?: string
  className?: string
}

/** Zwei Knöpfe: direkt fotografieren (Handy-Kamera) oder Bilder aus der Galerie wählen. */
export function PhotoInput({
  kind,
  onAdded,
  cameraLabel = 'Foto aufnehmen',
  galleryLabel = 'Bilder wählen',
  className = '',
}: Props) {
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()

  const handle = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError(undefined)
    try {
      onAdded(await processImages(files, kind))
    } catch (e) {
      console.error(e)
      setError('Das Bild konnte nicht verarbeitet werden. Bitte ein anderes Foto versuchen.')
    } finally {
      setBusy(false)
      if (camera.current) camera.current.value = ''
      if (gallery.current) gallery.current.value = ''
    }
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => camera.current?.click()}>
          <CameraIcon /> {cameraLabel}
        </button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => gallery.current?.click()}>
          <PhotosIcon /> {galleryLabel}
        </button>
        {busy && (
          <span className="inline-flex items-center gap-2 text-sm text-muted" role="status">
            <span className="size-4 animate-spin rounded-full border-2 border-line border-t-accent" />
            Bild wird verkleinert …
          </span>
        )}
      </div>
      {error && <p className="mt-2 text-sm text-red-800">{error}</p>}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        data-testid="camera-input"
        onChange={(e) => void handle(e.target.files)}
      />
      <input
        ref={gallery}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        data-testid="gallery-input"
        onChange={(e) => void handle(e.target.files)}
      />
    </div>
  )
}
