import type { AnalyzedLine, LineRole } from '../lib/parse/text-to-recipe'
import { LINE_ROLES } from '../lib/parse/text-to-recipe'

const ROLE_STYLES: Record<LineRole, { border: string; active: string }> = {
  titel: { border: 'border-l-accent', active: 'border-accent bg-accent text-white' },
  zutat: { border: 'border-l-ok', active: 'border-ok bg-ok text-white' },
  schritt: { border: 'border-l-info', active: 'border-info bg-info text-white' },
  notiz: { border: 'border-l-note', active: 'border-note bg-note text-white' },
  weg: { border: 'border-l-line', active: 'border-muted bg-muted text-white' },
}

interface Props {
  lines: AnalyzedLine[]
  onChange: (lines: AnalyzedLine[]) => void
}

/** Jede erkannte Zeile bekommt eine Rolle – vorgeschlagen von der App, per Antippen änderbar. */
export function LineAssignment({ lines, onChange }: Props) {
  const setRole = (index: number, role: LineRole) =>
    onChange(lines.map((l, i) => (i === index ? { ...l, role } : l)))

  const setFollowing = (index: number, role: LineRole) =>
    onChange(lines.map((l, i) => (i >= index && l.role !== 'weg' ? { ...l, role } : l)))

  return (
    <ol className="space-y-2" aria-label="Zeilen zuordnen">
      {lines.map((line, index) => (
        <li
          key={index}
          className={`rounded-lg border border-l-4 border-line bg-white p-2.5 ${ROLE_STYLES[line.role].border} ${
            line.role === 'weg' ? 'opacity-60' : ''
          }`}
          data-testid="assign-line"
          data-role={line.role}
        >
          <p className={`mb-2 ${line.role === 'weg' ? 'line-through' : ''} ${line.role === 'titel' ? 'font-serif text-lg font-semibold' : ''}`}>
            {line.text}
          </p>
          <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label={`Rolle für „${line.text}“`}>
            {LINE_ROLES.map(({ role, label }) => {
              const active = line.role === role
              return (
                <button
                  key={role}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  className={`min-h-8 rounded-full border px-3 text-sm font-medium ${
                    active ? ROLE_STYLES[role].active : 'border-line bg-white text-muted hover:border-ink'
                  }`}
                  onClick={() => setRole(index, role)}
                >
                  {label}
                </button>
              )
            })}
            {(line.role === 'zutat' || line.role === 'schritt') && index < lines.length - 1 && (
              <button
                type="button"
                className="ml-auto text-xs text-muted underline hover:text-ink"
                onClick={() => setFollowing(index, line.role)}
                title="Diese Rolle auch für alle folgenden Zeilen setzen"
              >
                alle folgenden auch
              </button>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}
