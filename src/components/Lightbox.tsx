import { useEffect, useRef } from 'react'
import { ImageView } from './ImageView'
import { CloseIcon } from './icons'

export type LightboxImage = { imageId?: string; blob?: Blob } | undefined

/** Großansicht eines Bildes (z. B. Originalzettel) – auf dem Handy mit Zwei-Finger-Zoom. */
export function Lightbox({ image, onClose }: { image: LightboxImage; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (image && !dialog.open) dialog.showModal()
    if (!image && dialog.open) dialog.close()
  }, [image])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto max-h-[95vh] max-w-[95vw] overflow-auto rounded-xl bg-black p-0"
      aria-label="Bild in groß"
    >
      {image && (
        <div className="relative">
          <button
            type="button"
            className="btn absolute top-2 right-2 bg-black/60 px-2 text-white hover:bg-black/80"
            onClick={onClose}
            aria-label="Schließen"
          >
            <CloseIcon />
          </button>
          <ImageView
            imageId={image.imageId}
            blob={image.blob}
            variant="full"
            alt="Bild in voller Größe"
            className="max-h-[95vh] w-auto"
          />
        </div>
      )}
    </dialog>
  )
}
