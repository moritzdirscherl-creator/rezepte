import { Navigate, useSearchParams } from 'react-router-dom'
import { findUrl } from '../lib/parse/text-to-recipe'

/**
 * Ziel des Android-„Teilen“-Menüs. Ein geteilter Link geht zum Link-Import,
 * längerer Text (z. B. aus WhatsApp) zum Text-Import.
 */
export function SharePage() {
  const [params] = useSearchParams()
  const title = params.get('title') ?? ''
  const text = params.get('text') ?? ''
  const url = params.get('url') || findUrl(text) || findUrl(title) || ''
  const rest = text.replace(url, '').trim()
  const target = new URLSearchParams()
  if (url) target.set('url', url)

  if (rest.length > 80 || rest.split('\n').length >= 3) {
    target.set('text', [title && !text.includes(title) ? title : '', rest].filter(Boolean).join('\n'))
    return <Navigate to={`/neu/text?${target}`} replace />
  }
  if (url) return <Navigate to={`/neu/link?${target}`} replace />
  target.set('text', [title, rest].filter(Boolean).join('\n'))
  return <Navigate to={`/neu/text?${target}`} replace />
}
