import { Link } from 'react-router-dom'

export function NotFoundPage({ what = 'Diese Seite gibt es nicht.' }: { what?: string }) {
  return (
    <div className="card mx-auto max-w-lg space-y-3 p-6 text-center">
      <h1 className="text-2xl">Nicht gefunden</h1>
      <p className="text-muted">{what}</p>
      <Link to="/" className="btn-primary">
        Zur Übersicht
      </Link>
    </div>
  )
}
