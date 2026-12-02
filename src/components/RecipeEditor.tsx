import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useCategories } from '../data/categories'
import type { ImageDraft } from '../data/recipes'
import { saveRecipe } from '../data/recipes'
import type { Recipe, RecipeFields } from '../data/schema'
import { DIFFICULTIES } from '../data/schema'
import { ingredientsToText, parseIngredientsText } from '../lib/parse/ingredient'
import { parseStepsText, stepsToText } from '../lib/parse/steps'
import { CategoryPicker } from './CategoryPicker'
import { ImageView } from './ImageView'
import { CheckIcon, CloseIcon, NoteIcon, PhotosIcon, TrashIcon } from './icons'
import { Lightbox, type LightboxImage } from './Lightbox'
import { PhotoInput } from './PhotoInput'
import { IngredientList, StepList } from './RecipeParts'
import { Notice } from './ui'

interface Props {
  recipeId?: string
  initialFields: RecipeFields
  initialImages: ImageDraft[]
  initialCoverId?: string
  onSaved: (id: string) => void
  onCancel?: () => void
  hint?: ReactNode
}

const toInput = (n: number | undefined) => (n === undefined ? '' : String(n).replace('.', ','))
const fromInput = (s: string) => {
  const n = Number(s.trim().replace(',', '.'))
  return s.trim() && Number.isFinite(n) && n >= 0 ? n : undefined
}

export function RecipeEditor({ recipeId, initialFields, initialImages, initialCoverId, onSaved, onCancel, hint }: Props) {
  const categories = useCategories() ?? []
  const [title, setTitle] = useState(initialFields.title)
  const [description, setDescription] = useState(initialFields.description)
  const [servings, setServings] = useState(toInput(initialFields.servings))
  const [servingsUnit, setServingsUnit] = useState(initialFields.servingsUnit ?? 'Personen')
  const [prep, setPrep] = useState(toInput(initialFields.prepMinutes))
  const [cook, setCook] = useState(toInput(initialFields.cookMinutes))
  const [total, setTotal] = useState(toInput(initialFields.totalMinutes))
  const [difficulty, setDifficulty] = useState<Recipe['difficulty']>(initialFields.difficulty)
  const [ingredientsText, setIngredientsText] = useState(() => ingredientsToText(initialFields.ingredients))
  const [stepsText, setStepsText] = useState(() => stepsToText(initialFields.steps))
  const [notes, setNotes] = useState(initialFields.notes)
  const [tags, setTags] = useState(initialFields.tags.join(', '))
  const [categoryIds, setCategoryIds] = useState(initialFields.categoryIds)
  const [sourceUrl, setSourceUrl] = useState(initialFields.sourceUrl ?? '')
  const [done, setDone] = useState(initialFields.status === 'fertig')
  const [images, setImages] = useState<ImageDraft[]>(initialImages)
  const [coverId, setCoverId] = useState(initialCoverId)
  const [error, setError] = useState<string>()
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [mobileTab, setMobileTab] = useState<'form' | 'original'>('form')
  const [zoom, setZoom] = useState<LightboxImage>()

  const ingredients = useMemo(() => parseIngredientsText(ingredientsText), [ingredientsText])
  const steps = useMemo(() => parseStepsText(stepsText), [stepsText])
  const originals = images.filter((i) => i.kind === 'original')

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const change =
    <T,>(setter: (v: T) => void) =>
    (v: T) => {
      setter(v)
      setDirty(true)
    }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Bitte einen Titel eingeben.')
      document.getElementById('rezept-titel')?.focus()
      return
    }
    setSaving(true)
    setError(undefined)
    try {
      const fields: RecipeFields = {
        ...initialFields,
        title: title.trim(),
        description: description.trim(),
        servings: fromInput(servings),
        servingsUnit: servingsUnit.trim() || undefined,
        prepMinutes: fromInput(prep),
        cookMinutes: fromInput(cook),
        totalMinutes: fromInput(total),
        difficulty,
        ingredients,
        steps,
        notes: notes.trim(),
        tags: tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        categoryIds,
        sourceUrl: sourceUrl.trim() || undefined,
        status: done ? 'fertig' : 'entwurf',
      }
      const id = await saveRecipe({ id: recipeId, fields, images, coverImageId: coverId })
      setDirty(false)
      onSaved(id)
    } catch (err) {
      console.error(err)
      setError('Speichern fehlgeschlagen. Ist der Speicher des Geräts voll?')
      setSaving(false)
    }
  }

  const originalPanel = originals.length > 0 && (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-medium text-muted">
        <NoteIcon size={16} /> Originalzettel zum Vergleichen
      </p>
      {originals.map((img) => (
        <button
          key={img.id}
          type="button"
          className="block w-full cursor-zoom-in"
          onClick={() => setZoom({ blob: img.blob })}
          aria-label="Zettel vergrößern"
        >
          <ImageView blob={img.blob} alt="Originalzettel" className="w-full rounded-lg border border-line bg-white" />
        </button>
      ))}
      <Lightbox image={zoom} onClose={() => setZoom(undefined)} />
    </div>
  )

  return (
    <form onSubmit={submit} className="pb-28" noValidate>
      {hint && <div className="mb-4">{hint}</div>}

      {originals.length > 0 && (
        <div className="mb-4 flex gap-2 lg:hidden" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'form'}
            className={`chip ${mobileTab === 'form' ? 'chip-active' : ''}`}
            onClick={() => setMobileTab('form')}
          >
            Rezept bearbeiten
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'original'}
            className={`chip ${mobileTab === 'original' ? 'chip-active' : ''}`}
            onClick={() => setMobileTab('original')}
          >
            Zettel ansehen
          </button>
        </div>
      )}

      <div className={originals.length ? 'lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-8' : ''}>
        {originals.length > 0 && (
          <aside className={`${mobileTab === 'original' ? '' : 'hidden'} lg:block`}>
            <div className="lg:sticky lg:top-4 lg:max-h-[calc(100vh-2rem)] lg:overflow-auto">{originalPanel}</div>
          </aside>
        )}

        <div className={`space-y-6 ${mobileTab === 'original' ? 'hidden lg:block' : ''}`}>
          <section className="card space-y-4 p-4">
            <div>
              <label className="label" htmlFor="rezept-titel">
                Titel *
              </label>
              <input
                id="rezept-titel"
                className="w-full font-serif text-xl"
                value={title}
                onChange={(e) => change(setTitle)(e.target.value)}
                placeholder="z. B. Papas Gulasch"
                required
              />
            </div>
            <div>
              <label className="label" htmlFor="rezept-beschreibung">
                Kurzbeschreibung
              </label>
              <textarea
                id="rezept-beschreibung"
                className="w-full"
                rows={2}
                value={description}
                onChange={(e) => change(setDescription)(e.target.value)}
                placeholder="Was ist das Besondere?"
              />
            </div>
            <div className="grid grid-cols-2 items-end gap-3 sm:grid-cols-4">
              <div>
                <label className="label" htmlFor="rezept-portionen">
                  Menge
                </label>
                <input
                  id="rezept-portionen"
                  inputMode="decimal"
                  className="w-full"
                  value={servings}
                  onChange={(e) => change(setServings)(e.target.value)}
                  placeholder="4"
                />
              </div>
              <div>
                <label className="label" htmlFor="rezept-einheit">
                  Einheit
                </label>
                <input
                  id="rezept-einheit"
                  list="portion-einheiten"
                  className="w-full"
                  value={servingsUnit}
                  onChange={(e) => change(setServingsUnit)(e.target.value)}
                />
                <datalist id="portion-einheiten">
                  <option value="Personen" />
                  <option value="Portionen" />
                  <option value="Stück" />
                  <option value="Blech" />
                  <option value="Springform" />
                  <option value="Gläser" />
                </datalist>
              </div>
              <div className="col-span-2">
                <label className="label" htmlFor="rezept-schwierigkeit">
                  Aufwand
                </label>
                <select
                  id="rezept-schwierigkeit"
                  className="w-full"
                  value={difficulty ?? ''}
                  onChange={(e) => change(setDifficulty)((e.target.value || undefined) as Recipe['difficulty'])}
                >
                  <option value="">–</option>
                  {DIFFICULTIES.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-3 items-end gap-3">
              {(
                [
                  ['rezept-vorbereitung', 'Vorbereitung (Min.)', prep, setPrep],
                  ['rezept-garzeit', 'Koch-/Backzeit (Min.)', cook, setCook],
                  ['rezept-gesamt', 'Gesamt (Min.)', total, setTotal],
                ] as const
              ).map(([id, label, value, setter]) => (
                <div key={id}>
                  <label className="label" htmlFor={id}>
                    {label}
                  </label>
                  <input
                    id={id}
                    inputMode="numeric"
                    className="w-full"
                    value={value}
                    onChange={(e) => change(setter)(e.target.value)}
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="card space-y-3 p-4">
            <div>
              <label className="label" htmlFor="rezept-zutaten">
                Zutaten
              </label>
              <p className="mb-2 text-sm text-muted">
                Eine Zutat pro Zeile, z. B. „200 g Mehl“. Zwischenüberschriften mit Doppelpunkt: „Für den Teig:“
              </p>
              <textarea
                id="rezept-zutaten"
                className="w-full font-mono text-[15px]"
                rows={Math.max(6, ingredientsText.split('\n').length + 1)}
                value={ingredientsText}
                onChange={(e) => change(setIngredientsText)(e.target.value)}
                placeholder={'Für den Teig:\n250 g Mehl\n125 g Butter\n1 Prise Salz'}
              />
            </div>
            {ingredients.length > 0 && (
              <details open className="rounded-lg bg-paper p-3">
                <summary className="cursor-pointer text-sm font-medium text-muted">So erkannt</summary>
                <div className="mt-2 text-[15px]">
                  <IngredientList groups={ingredients} />
                </div>
              </details>
            )}
          </section>

          <section className="card space-y-3 p-4">
            <div>
              <label className="label" htmlFor="rezept-schritte">
                Zubereitung
              </label>
              <p className="mb-2 text-sm text-muted">Ein Arbeitsschritt pro Zeile. Abschnitte mit Doppelpunkt: „Füllung:“</p>
              <textarea
                id="rezept-schritte"
                className="w-full"
                rows={Math.max(6, stepsText.split('\n').length + 2)}
                value={stepsText}
                onChange={(e) => change(setStepsText)(e.target.value)}
                placeholder={'Butter und Zucker schaumig rühren.\nEier nach und nach unterrühren.'}
              />
            </div>
            {steps.length > 0 && (
              <details className="rounded-lg bg-paper p-3">
                <summary className="cursor-pointer text-sm font-medium text-muted">Vorschau</summary>
                <div className="mt-2 text-[15px]">
                  <StepList steps={steps} />
                </div>
              </details>
            )}
          </section>

          <section className="card space-y-3 p-4">
            <label className="label" htmlFor="rezept-notizen">
              Tipps & Anmerkungen
            </label>
            <textarea
              id="rezept-notizen"
              className="w-full"
              rows={3}
              value={notes}
              onChange={(e) => change(setNotes)(e.target.value)}
              placeholder="z. B. „Papa nimmt immer etwas mehr Kümmel.“"
            />
          </section>

          <section className="card space-y-4 p-4">
            <h2 className="text-lg font-semibold">Kategorien</h2>
            <CategoryPicker categories={categories} selected={categoryIds} onChange={change(setCategoryIds)} allowAdd />
            <div>
              <label className="label" htmlFor="rezept-tags">
                Stichwörter (mit Komma getrennt)
              </label>
              <input
                id="rezept-tags"
                className="w-full"
                value={tags}
                onChange={(e) => change(setTags)(e.target.value)}
                placeholder="z. B. schnell, Lieblingsessen"
              />
            </div>
            <div>
              <label className="label" htmlFor="rezept-quelle">
                Quelle (Link)
              </label>
              <input
                id="rezept-quelle"
                type="url"
                inputMode="url"
                className="w-full"
                value={sourceUrl}
                onChange={(e) => change(setSourceUrl)(e.target.value)}
                placeholder="https://…"
              />
            </div>
          </section>

          <section className="card space-y-4 p-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <PhotosIcon /> Bilder
            </h2>
            {images.length > 0 && (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {images.map((img) => {
                  const isCover = (coverId ?? images.find((i) => i.kind === 'foto')?.id ?? images[0]?.id) === img.id
                  return (
                    <li key={img.id} className="overflow-hidden rounded-lg border border-line bg-white">
                      <ImageView blob={img.thumb} alt="" className="aspect-square w-full object-cover" />
                      <div className="space-y-1 p-2 text-sm">
                        <div className="flex gap-1">
                          <button
                            type="button"
                            className={`chip min-h-8 flex-1 justify-center px-2 ${img.kind === 'original' ? 'chip-active' : ''}`}
                            onClick={() =>
                              change(setImages)(images.map((i) => (i.id === img.id ? { ...i, kind: 'original' } : i)))
                            }
                          >
                            Zettel
                          </button>
                          <button
                            type="button"
                            className={`chip min-h-8 flex-1 justify-center px-2 ${img.kind === 'foto' ? 'chip-active' : ''}`}
                            onClick={() =>
                              change(setImages)(images.map((i) => (i.id === img.id ? { ...i, kind: 'foto' } : i)))
                            }
                          >
                            Foto
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <button
                            type="button"
                            className={`btn-ghost min-h-8 px-2 text-sm ${isCover ? 'text-accent' : 'text-muted'}`}
                            onClick={() => change(setCoverId)(img.id)}
                            aria-pressed={isCover}
                          >
                            {isCover ? <CheckIcon size={16} /> : null} Titelbild
                          </button>
                          <button
                            type="button"
                            className="btn-ghost min-h-8 px-2 text-red-800"
                            aria-label="Bild entfernen"
                            onClick={() => change(setImages)(images.filter((i) => i.id !== img.id))}
                          >
                            <TrashIcon size={16} />
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <PhotoInput kind="foto" onAdded={(added) => change(setImages)([...images, ...added])} />
            <p className="text-sm text-muted">„Zettel“ = abfotografiertes Original, „Foto“ = Bild vom fertigen Gericht.</p>
          </section>

          <section className="card p-4">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 size-5 accent-accent"
                checked={done}
                onChange={(e) => change(setDone)(e.target.checked)}
              />
              <span>
                <span className="font-medium">Rezept ist fertig abgetippt</span>
                <span className="block text-sm text-muted">
                  Ohne Haken erscheint es unter „Noch abzutippen“.
                </span>
              </span>
            </label>
          </section>

          {error && <Notice tone="error">{error}</Notice>}
        </div>
      </div>

      <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto flex max-w-5xl justify-end gap-2">
          {onCancel && (
            <button type="button" className="btn-secondary" onClick={onCancel}>
              <CloseIcon /> Abbrechen
            </button>
          )}
          <button type="submit" className="btn-primary min-w-36" disabled={saving}>
            <CheckIcon /> {saving ? 'Speichert …' : 'Speichern'}
          </button>
        </div>
      </div>
    </form>
  )
}
