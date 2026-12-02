import { useEffect, useRef, type ImgHTMLAttributes } from 'react'
import { useImage } from '../data/recipes'

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & {
  blob?: Blob
  imageId?: string
  variant?: 'thumb' | 'full'
}

/** Zeigt ein Bild aus der lokalen Datenbank (per ID) oder direkt aus einem Blob. */
export function ImageView({ blob, imageId, variant = 'thumb', alt = '', ...rest }: Props) {
  const stored = useImage(blob ? undefined : imageId)
  const source = blob ?? (stored ? (variant === 'full' ? stored.blob : stored.thumb) : undefined)
  if (!source) return <div className={`bg-accent-soft ${rest.className ?? ''}`} aria-hidden="true" />
  return <BlobImage blob={source} alt={alt} {...rest} />
}

/** <img> mit Object-URL, die beim Wechsel/Aufräumen wieder freigegeben wird. */
function BlobImage({ blob, ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { blob: Blob }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const img = ref.current
    if (!img) return
    const url = URL.createObjectURL(blob)
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return <img ref={ref} {...rest} />
}
