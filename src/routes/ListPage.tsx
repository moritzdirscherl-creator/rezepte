import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CategoryPicker } from '../components/CategoryPicker'
import { CameraIcon, FilterIcon, NoteIcon, PencilIcon, SearchIcon, ShieldIcon, TextIcon } from '../components/icons'
import { RecipeCard } from '../components/RecipeCard'
import { Notice, Spinner } from '../components/ui'
import { useCategories } from '../data/categories'
import { getMeta } from '../data/db'
import { useRecipes } from '../data/recipes'
import { buildSearchIndex, filterRecipes, type RecipeFilter } from '../lib/search'

const BACKUP_REMINDER_DAYS = 14

export function ListPage() {
  const recipes = useRecipes()
  const categories = useCategories()
  const lastBackup = useLiveQuery(() => getMeta<string>('lastBackupAt'), [], null)
  const [params, setParams] = useSearchParams()
  const [showFilters, setShowFilters] = useState(false)
  const [now] = useState(() => Date.now())

  const filter: RecipeFilter = {
    query: params.get('q') ?? '',
    categoryIds: (params.get('kat') ?? '').split(',').filter(Boolean),
    maxMinutes: Number(params.get('zeit')) || undefined,
    status: (params.get('status') as RecipeFilter['status']) || 'alle',
    sort: (params.get('sort') as RecipeFilter['sort']) || 'neu',
  }

  const update = (changes: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const [k, v] of Object.entries(changes)) {
          if (v) next.set(k, v)
          else next.delete(k)
        }
        return next
      },
      { replace: true },
    )

  const index = useMemo(
    () => (recipes && categories ? buildSearchIndex(recipes, categories) : undefined),
    [recipes, categories],
  )
  const results = useMemo(
    () => (recipes && categories ? filterRecipes(recipes, categories, filter, index) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [recipes, categories, index, params],
  )
  const categoryMap = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])

  if (!recipes || !categories) return <Spinner />

  if (recipes.length === 0) return <Welcome />

  const drafts = recipes.filter((r) => r.status === 'entwurf').length
  const activeFilters = filter.categoryIds.length + (filter.maxMinutes ? 1 : 0) + (filter.status !== 'alle' ? 1 : 0)
  const backupDue =
    lastBackup !== null &&
    (!lastBackup || now - new Date(lastBackup).getTime() > BACKUP_REMINDER_DAYS * 86_400_000)

  return (
    <div className="space-y-4">
      {backupDue && (
        <Notice tone="warn" className="no-print flex flex-wrap items-center gap-3">
          <ShieldIcon className="shrink-0" />
          <span className="flex-1">
            {lastBackup
              ? `Letzte Sicherung vor über ${BACKUP_REMINDER_DAYS} Tagen.`
              : 'Noch keine Sicherung erstellt.'}{' '}
            Die Rezepte liegen nur auf diesem Gerät.
          </span>
          <Link to="/sicherung" className="btn-secondary min-h-9 py-1 text-sm">
            Jetzt sichern
          </Link>
        </Notice>
      )}

      <div className="flex gap-2">
        <label className="relative flex-1">
          <span className="sr-only">Rezepte durchsuchen</span>
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="h-12 w-full pl-10 text-base"
            placeholder="Suchen: Titel, Zutat, Kategorie …"
            value={filter.query}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        <button
          type="button"
          className={`btn-secondary h-12 ${showFilters || activeFilters ? 'border-accent text-accent' : ''}`}
          onClick={() => setShowFilters((s) => !s)}
          aria-expanded={showFilters}
          aria-controls="filter-panel"
        >
          <FilterIcon />
          <span className="hidden sm:inline">Filter</span>
          {activeFilters > 0 && (
            <span className="rounded-full bg-accent px-2 text-sm text-white">{activeFilters}</span>
          )}
        </button>
      </div>

      {drafts > 0 && (
        <button
          type="button"
          className={`chip ${filter.status === 'entwurf' ? 'chip-active' : 'border-note/40 bg-note-soft text-note'}`}
          onClick={() => update({ status: filter.status === 'entwurf' ? undefined : 'entwurf' })}
          aria-pressed={filter.status === 'entwurf'}
        >
          <NoteIcon size={16} /> Noch abzutippen ({drafts})
        </button>
      )}

      {showFilters && (
        <section id="filter-panel" className="card space-y-4 p-4">
          <CategoryPicker
            categories={categories}
            selected={filter.categoryIds}
            onChange={(ids) => update({ kat: ids.join(',') })}
          />
          <fieldset>
            <legend className="label">Zeit</legend>
            <div className="flex flex-wrap gap-2">
              {[
                [undefined, 'egal'],
                ['30', 'bis 30 Min.'],
                ['60', 'bis 1 Std.'],
              ].map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  className={`chip ${String(filter.maxMinutes ?? '') === (value ?? '') ? 'chip-active' : ''}`}
                  onClick={() => update({ zeit: value })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Status</legend>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['alle', 'Alle'],
                  ['fertig', 'Fertig'],
                  ['entwurf', 'Noch abzutippen'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`chip ${filter.status === value ? 'chip-active' : ''}`}
                  onClick={() => update({ status: value === 'alle' ? undefined : value })}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor="sortierung">
                Sortierung
              </label>
              <select
                id="sortierung"
                value={filter.sort}
                onChange={(e) => update({ sort: e.target.value === 'neu' ? undefined : e.target.value })}
              >
                <option value="neu">{filter.query ? 'Beste Treffer' : 'Zuletzt geändert'}</option>
                <option value="az">Alphabetisch</option>
                <option value="alt">Älteste zuerst</option>
              </select>
            </div>
            {activeFilters > 0 && (
              <button
                type="button"
                className="btn-ghost text-accent"
                onClick={() => update({ kat: undefined, zeit: undefined, status: undefined })}
              >
                Filter zurücksetzen
              </button>
            )}
          </div>
        </section>
      )}

      <p className="text-sm text-muted" aria-live="polite">
        {results.length === recipes.length
          ? `${recipes.length} ${recipes.length === 1 ? 'Rezept' : 'Rezepte'}`
          : `${results.length} von ${recipes.length} Rezepten`}
      </p>

      {results.length === 0 ? (
        <div className="card p-8 text-center text-muted">
          Nichts gefunden. Anderen Suchbegriff probieren oder Filter zurücksetzen.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {results.map((r) => (
            <RecipeCard key={r.id} recipe={r} categories={categoryMap} />
          ))}
        </div>
      )}
    </div>
  )
}

function Welcome() {
  return (
    <div className="mx-auto max-w-2xl space-y-6 py-4">
      <div className="space-y-2">
        <h1 className="text-3xl">Willkommen bei den Familien-Rezepten</h1>
        <p className="text-lg text-muted">
          Hier landen Papas Zettel, Omas Klassiker und die Lieblingsrezepte aus dem Internet – geordnet, durchsuchbar
          und druckbar.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Link to="/neu/zettel" className="card flex flex-col gap-2 p-4 hover:border-accent">
          <CameraIcon className="text-accent" size={28} />
          <span className="font-semibold">Zettel abfotografieren</span>
          <span className="text-sm text-muted">Foto speichern und den Text per Google Lens übernehmen.</span>
        </Link>
        <Link to="/neu/text" className="card flex flex-col gap-2 p-4 hover:border-accent">
          <TextIcon className="text-accent" size={28} />
          <span className="font-semibold">Text einfügen</span>
          <span className="text-sm text-muted">Aus WhatsApp, E-Mail oder von einer Webseite.</span>
        </Link>
        <Link to="/neu/manuell" className="card flex flex-col gap-2 p-4 hover:border-accent">
          <PencilIcon className="text-accent" size={28} />
          <span className="font-semibold">Selbst eintippen</span>
          <span className="text-sm text-muted">Rezept direkt im Formular erfassen.</span>
        </Link>
      </div>
      <Notice tone="info">
        Die Rezepte werden <strong>nur auf diesem Gerät</strong> gespeichert. Über{' '}
        <Link to="/sicherung" className="underline">
          Sicherung
        </Link>{' '}
        kannst du sie als Datei sichern und mit der Familie teilen – oder eine Sicherung einspielen.
      </Notice>
    </div>
  )
}
