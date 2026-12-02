import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardIcon, LinkIcon, ShareIcon, TrashIcon } from '../components/icons'
import { ImageView } from '../components/ImageView'
import { LensHelp } from '../components/LensHelp'
import { LineAssignment } from '../components/LineAssignment'
import { PhotoInput } from '../components/PhotoInput'
import { RecipeEditor } from '../components/RecipeEditor'
import { Notice, PageHeader, Spinner } from '../components/ui'
import { useCategories } from '../data/categories'
import type { ImageDraft } from '../data/recipes'
import { useRecipe, useRecipeImages } from '../data/recipes'
import type { Category, Recipe, RecipeFields } from '../data/schema'
import { bookmarkletCode, decodeBookmarkletPayload } from '../lib/bookmarklet'
import { processImage } from '../lib/images'
import { findRecipeNode, mapSchemaRecipe } from '../lib/parse/jsonld'
import {
  analyzeRecipeText,
  buildRecipeFromLines,
  type AnalyzedLine,
  type RecipeMeta,
} from '../lib/parse/text-to-recipe'
import { shareOrDownload } from '../lib/share'

export type ImportMode = 'zettel' | 'text' | 'link' | 'abtippen'
type Step = 'fotos' | 'text' | 'zuordnung' | 'editor'

const TITLES: Record<ImportMode, string> = {
  zettel: 'Zettel abfotografieren',
  text: 'Text einfügen',
  link: 'Rezept aus dem Internet',
  abtippen: 'Zettel abtippen',
}

const STEP_LABELS: Record<Step, string> = {
  fotos: 'Fotos',
  text: 'Text',
  zuordnung: 'Zeilen zuordnen',
  editor: 'Prüfen & speichern',
}

interface EditorInit {
  version: number
  fields: RecipeFields
  images: ImageDraft[]
  coverId?: string
  recipeId?: string
  notice?: string
}

export function ImportPage({ mode }: { mode: ImportMode }) {
  const { id } = useParams()
  const existing = useRecipe(mode === 'abtippen' ? id : undefined)
  const existingImages = useRecipeImages(mode === 'abtippen' ? id : undefined)
  if (mode === 'abtippen' && (existing === undefined || existingImages === undefined)) return <Spinner />
  return (
    <ImportFlow
      key={`${mode}-${id ?? ''}`}
      mode={mode}
      existing={existing ?? undefined}
      existingImages={existingImages ?? []}
    />
  )
}

function ImportFlow({
  mode,
  existing,
  existingImages,
}: {
  mode: ImportMode
  existing?: Recipe
  existingImages: ImageDraft[]
}) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const categories = useCategories()
  const steps: Step[] = mode === 'zettel' ? ['fotos', 'text', 'zuordnung', 'editor'] : ['text', 'zuordnung', 'editor']
  const [step, setStep] = useState<Step>(steps[0])
  const [photos, setPhotos] = useState<ImageDraft[]>([])
  const [text, setText] = useState(params.get('text') ?? '')
  const [url, setUrl] = useState(params.get('url') ?? '')
  const [lines, setLines] = useState<AnalyzedLine[]>([])
  const [meta, setMeta] = useState<RecipeMeta>({})
  const [editor, setEditor] = useState<EditorInit>()
  const dataParam = params.get('daten')
  // Daten vom Lesezeichen-Helfer: einmal beim Öffnen auslesen
  const [webDraft] = useState(() => {
    if (!dataParam) return undefined
    const payload = decodeBookmarkletPayload(dataParam)
    const node = payload && findRecipeNode(payload.r)
    return node ? mapSchemaRecipe(node, payload.u) : undefined
  })
  const [message, setMessage] = useState<string | undefined>(
    dataParam && !webDraft
      ? 'Die übergebenen Rezeptdaten konnten nicht gelesen werden. Bitte den Text kopieren und einfügen.'
      : undefined,
  )
  const [busy, setBusy] = useState(!!webDraft)
  const handledData = useRef(false)

  const referenceImages = mode === 'abtippen' ? existingImages.filter((i) => i.kind === 'original') : photos

  // Rezept vom Lesezeichen-Helfer: Bild versuchen zu laden, dann direkt in den Editor
  useEffect(() => {
    if (!webDraft || handledData.current || !categories) return
    handledData.current = true
    const draft = webDraft
    const fields = { ...draft.fields, categoryIds: matchCategories(draft.categoryHints, categories) }
    void fetchImage(draft.imageUrl).then((image) => {
      setBusy(false)
      setEditor({
        version: Date.now(),
        fields,
        images: image ? [image] : [],
        notice: image
          ? undefined
          : draft.imageUrl
            ? 'Das Bild der Webseite konnte nicht übernommen werden – du kannst unten selbst eins hinzufügen.'
            : undefined,
      })
      setStep('editor')
    })
  }, [webDraft, categories])

  const goToAssignment = () => {
    const analysis = analyzeRecipeText(text)
    setLines(analysis.lines)
    setMeta(analysis.meta)
    setStep('zuordnung')
  }

  const goToEditor = (fromLines: AnalyzedLine[] = lines) => {
    const built = buildRecipeFromLines(fromLines, meta)
    built.sourceType = mode === 'link' ? 'web' : mode === 'abtippen' ? (existing?.sourceType ?? 'zettel') : mode
    built.sourceUrl = url.trim() || existing?.sourceUrl
    if (mode === 'abtippen' && existing) {
      setEditor({
        version: Date.now(),
        fields: mergeIntoExisting(existing, built),
        images: existingImages,
        coverId: existing.coverImageId,
        recipeId: existing.id,
      })
    } else {
      setEditor({ version: Date.now(), fields: built, images: photos })
    }
    setStep('editor')
  }

  const paste = async () => {
    try {
      const clip = await navigator.clipboard.readText()
      if (clip.trim()) setText((t) => (t.trim() ? `${t.trim()}\n${clip}` : clip))
      else setMessage('Die Zwischenablage ist leer. Erst den Text in Lens/Live Text kopieren.')
    } catch {
      setMessage('Einfügen wurde nicht erlaubt. Bitte lange in das Textfeld tippen und „Einfügen“ wählen.')
    }
  }

  const currentIndex = steps.indexOf(step)

  return (
    <div>
      <PageHeader
        title={mode === 'abtippen' && existing ? `„${existing.title}“ abtippen` : TITLES[mode]}
        back={mode === 'abtippen' && existing ? `/rezept/${existing.id}` : '/neu'}
      />

      {!dataParam && (
        <ol className="no-print mb-5 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label="Schritte">
          {steps.map((s, i) => (
            <li
              key={s}
              className={i === currentIndex ? 'font-semibold text-accent' : i < currentIndex ? 'text-ink' : 'text-muted'}
              aria-current={i === currentIndex ? 'step' : undefined}
            >
              {i + 1}. {STEP_LABELS[s]}
            </li>
          ))}
        </ol>
      )}

      {message && (
        <Notice tone="warn" className="mb-4">
          {message}
        </Notice>
      )}

      {busy && <Spinner label="Rezept wird übernommen …" />}

      {step === 'fotos' && (
        <section className="mx-auto max-w-2xl space-y-4">
          <p className="text-lg">
            Fotografiere den Zettel (Vorder- und Rückseite sind möglich). Das Foto wird als Original beim Rezept
            gespeichert.
          </p>
          <PhotoInput kind="original" onAdded={(added) => setPhotos((p) => [...p, ...added])} cameraLabel="Zettel fotografieren" />
          {photos.length > 0 && (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {photos.map((p) => (
                <li key={p.id} className="relative">
                  <ImageView blob={p.thumb} alt="Zettel" className="w-full rounded-lg border border-line" />
                  <button
                    type="button"
                    className="btn absolute top-1 right-1 min-h-9 bg-white/90 px-2 text-red-800"
                    aria-label="Foto entfernen"
                    onClick={() => setPhotos((list) => list.filter((x) => x.id !== p.id))}
                  >
                    <TrashIcon size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setStep('text')}>
              Ohne Foto weiter
            </button>
            <button type="button" className="btn-primary" disabled={!photos.length} onClick={() => setStep('text')}>
              Weiter
            </button>
          </div>
        </section>
      )}

      {step === 'text' && (
        <section className={referenceImages.length ? 'grid gap-6 lg:grid-cols-[2fr_3fr]' : 'mx-auto max-w-2xl'}>
          {referenceImages.length > 0 && (
            <div className="space-y-3">
              {referenceImages.map((img) => (
                <ImageView key={img.id} blob={img.blob} alt="Zettel" className="w-full rounded-lg border border-line bg-white" />
              ))}
              <button
                type="button"
                className="btn-secondary w-full"
                onClick={() =>
                  void shareOrDownload(referenceImages[0].blob, 'zettel.jpg', 'Zettel').then((r) => {
                    if (r === 'downloaded')
                      setMessage('Foto gespeichert. Jetzt in der Galerie öffnen und mit Lens/Live Text den Text kopieren.')
                  })
                }
              >
                <ShareIcon /> Foto an Google Lens / Fotos-App senden
              </button>
              <p className="text-sm text-muted">
                Android: Im Teilen-Menü „Google Lens“ wählen. iPhone: „Bild sichern“ und in der Fotos-App Live Text
                nutzen.
              </p>
            </div>
          )}
          <div className="space-y-4">
            {mode === 'link' && <LinkHelp url={url} setUrl={setUrl} />}
            {(mode === 'zettel' || mode === 'abtippen') && <LensHelp open={!referenceImages.length} />}
            <div>
              <div className="mb-1 flex flex-wrap items-end justify-between gap-2">
                <label className="label mb-0" htmlFor="import-text">
                  {mode === 'link' ? 'Rezepttext von der Webseite' : 'Rezepttext'}
                </label>
                <button type="button" className="btn-secondary min-h-9 py-1 text-sm" onClick={() => void paste()}>
                  <ClipboardIcon size={16} /> Aus Zwischenablage einfügen
                </button>
              </div>
              <textarea
                id="import-text"
                className="w-full text-[16px]"
                rows={14}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  mode === 'link'
                    ? 'Auf der Webseite Zutaten und Zubereitung markieren, kopieren und hier einfügen.'
                    : 'Hier den erkannten oder kopierten Text einfügen …'
                }
              />
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {mode === 'zettel' && (
                <button type="button" className="btn-secondary" onClick={() => setStep('fotos')}>
                  Zurück
                </button>
              )}
              {!text.trim() && (mode === 'link' || mode === 'zettel') && (
                <button type="button" className="btn-secondary" onClick={() => goToEditor([])}>
                  {mode === 'link' ? 'Nur Link speichern' : 'Ohne Text weiter'}
                </button>
              )}
              <button type="button" className="btn-primary" disabled={!text.trim()} onClick={goToAssignment}>
                Weiter
              </button>
            </div>
          </div>
        </section>
      )}

      {step === 'zuordnung' && (
        <section className="mx-auto max-w-3xl space-y-4">
          <p className="text-lg">
            Die App hat jede Zeile eingeordnet. Stimmt etwas nicht, tippe auf die richtige Rolle. Tippfehler korrigierst
            du im nächsten Schritt.
          </p>
          <LineAssignment lines={lines} onChange={setLines} />
          <div className="no-print sticky bottom-0 -mx-4 flex justify-end gap-2 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur">
            <button type="button" className="btn-secondary" onClick={() => setStep('text')}>
              Zurück
            </button>
            <button type="button" className="btn-primary" onClick={() => goToEditor()}>
              Weiter zum Prüfen
            </button>
          </div>
        </section>
      )}

      {step === 'editor' && editor && (
        <RecipeEditor
          key={editor.version}
          recipeId={editor.recipeId}
          initialFields={editor.fields}
          initialImages={editor.images}
          initialCoverId={editor.coverId}
          onSaved={(savedId) => navigate(`/rezept/${savedId}`, { replace: true })}
          onCancel={dataParam ? () => navigate('/') : () => setStep('zuordnung')}
          hint={
            <Notice tone="info">
              {editor.notice ?? 'Bitte alles kurz prüfen und unleserliche Stellen korrigieren – dann speichern.'}
            </Notice>
          }
        />
      )}
    </div>
  )
}

function LinkHelp({ url, setUrl }: { url: string; setUrl: (u: string) => void }) {
  const appUrl = `${window.location.origin}${window.location.pathname}`
  const href = useMemo(() => bookmarkletCode(appUrl), [appUrl])
  const linkRef = useRef<HTMLAnchorElement>(null)
  useEffect(() => {
    // React blockiert javascript:-Links im JSX, daher direkt am Element setzen.
    linkRef.current?.setAttribute('href', href)
  }, [href])
  return (
    <div className="space-y-4">
      <div>
        <label className="label" htmlFor="import-url">
          Link zum Rezept
        </label>
        <div className="relative">
          <LinkIcon className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" size={18} />
          <input
            id="import-url"
            type="url"
            inputMode="url"
            className="w-full pl-9"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://…"
          />
        </div>
        <p className="mt-1 text-sm text-muted">Der Link wird als Quelle gespeichert.</p>
      </div>
      <Notice tone="info">
        <p>
          Ohne eigenen Server darf die App fremde Webseiten nicht selbst abrufen. Darum: Auf der Rezeptseite Zutaten und
          Zubereitung <strong>markieren, kopieren und unten einfügen</strong>.
        </p>
      </Notice>
      <details className="rounded-xl border border-line bg-white p-4">
        <summary className="cursor-pointer font-medium">Am Computer: Lesezeichen-Helfer (übernimmt Rezepte mit einem Klick)</summary>
        <div className="mt-3 space-y-2 text-[15px]">
          <p>
            Ziehe diesen Knopf in die Lesezeichenleiste deines Browsers:{' '}
            <a
              ref={linkRef}
              className="btn-primary min-h-9 py-1 text-sm"
              onClick={(e) => {
                e.preventDefault()
                window.alert('Diesen Knopf in die Lesezeichenleiste ziehen – nicht hier anklicken.')
              }}
            >
              → Rezept übernehmen
            </a>
          </p>
          <p className="text-muted">
            Danach auf einer Rezeptseite (z. B. Chefkoch) auf das Lesezeichen klicken – das Rezept öffnet sich fertig
            ausgefüllt in dieser App. Funktioniert bei den meisten großen Rezeptseiten.
          </p>
        </div>
      </details>
    </div>
  )
}

function normalize(s: string) {
  return s.toLowerCase().replace(/[^a-zäöüß]/g, '')
}

/** Ordnet Begriffe der Webseite (recipeCategory, keywords) vorhandenen Kategorien zu. */
function matchCategories(hints: string[], categories: Category[]): string[] {
  const ids = new Set<string>()
  const internet = categories.find((c) => c.id === 'von-aus-dem-internet')
  if (internet) ids.add(internet.id)
  for (const hint of hints) {
    const h = normalize(hint)
    if (h.length < 3) continue
    for (const c of categories) {
      const n = normalize(c.name)
      if (n === h || n.split('und').includes(h) || (h.length > 4 && n.startsWith(h))) ids.add(c.id)
    }
  }
  return [...ids]
}

async function fetchImage(url: string | undefined): Promise<ImageDraft | undefined> {
  if (!url) return undefined
  try {
    const res = await fetch(url, { mode: 'cors' })
    if (!res.ok) return undefined
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return undefined
    return await processImage(blob, 'foto')
  } catch {
    return undefined
  }
}

function mergeIntoExisting(existing: Recipe, built: RecipeFields): RecipeFields {
  const placeholderTitle = !existing.title || /^(zettel vom|ohne titel)/i.test(existing.title)
  return {
    ...existing,
    title: placeholderTitle && built.title ? built.title : existing.title,
    description: existing.description || built.description,
    servings: existing.servings ?? built.servings,
    servingsUnit: existing.servings ? existing.servingsUnit : built.servingsUnit,
    prepMinutes: existing.prepMinutes ?? built.prepMinutes,
    cookMinutes: existing.cookMinutes ?? built.cookMinutes,
    totalMinutes: existing.totalMinutes ?? built.totalMinutes,
    ingredients: built.ingredients.length ? built.ingredients : existing.ingredients,
    steps: built.steps.length ? built.steps : existing.steps,
    notes: [existing.notes, built.notes].filter(Boolean).join('\n'),
    status: 'fertig',
  }
}
