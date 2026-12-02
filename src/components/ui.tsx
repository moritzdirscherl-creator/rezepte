import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { BackIcon } from './icons'

export function PageHeader({
  title,
  back,
  actions,
  subtitle,
}: {
  title: ReactNode
  back?: string | true
  actions?: ReactNode
  subtitle?: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <div className="no-print mb-5 flex flex-wrap items-start gap-3">
      {back && (
        <button
          type="button"
          className="btn-ghost -ml-2 px-2"
          onClick={() => (back === true ? navigate(-1) : navigate(back))}
          aria-label="Zurück"
        >
          <BackIcon />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl leading-tight sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Notice({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: 'info' | 'warn' | 'ok' | 'error'
  children: ReactNode
  className?: string
}) {
  const styles = {
    info: 'border-info/20 bg-info-soft text-info',
    warn: 'border-note/25 bg-note-soft text-note',
    ok: 'border-ok/25 bg-ok-soft text-ok',
    error: 'border-red-200 bg-red-50 text-red-800',
  }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 ${styles} ${className}`}>
      {children}
    </div>
  )
}

export function Spinner({ label = 'Lädt …' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-8 text-muted" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-accent" />
      {label}
    </div>
  )
}
