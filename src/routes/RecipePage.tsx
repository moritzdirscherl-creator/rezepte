import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  BackIcon,
  ClockIcon,
  MinusIcon,
  NoteIcon,
  PencilIcon,
  PlusIcon,
  PrinterIcon,
  ShareIcon,
  SunIcon,
  UsersIcon,
} from '../components/icons'
import { ImageView } from '../components/ImageView'
import { Lightbox, type LightboxImage } from '../components/Lightbox'
import { IngredientList, StepList } from '../components/RecipeParts'
import { Notice, Spinner } from '../components/ui'
import { backupFileName, exportZip } from '../data/backup'
import { useCategories } from '../data/categories'
import { useRecipe, useRecipeImages } from '../data/recipes'
import type { Recipe } from '../data/schema'
import { formatMinutes } from '../lib/parse/duration'
import { formatQty } from '../lib/parse/ingredient'
import { shareOrDownload } from '../lib/share'
import { useWakeLock } from '../lib/useWakeLock'
import { NotFoundPage } from './NotFoundPage'

export function RecipePage() {
  const { id } = useParams()
  const recipe = useRecipe(id)
  if (recipe === undefined) return <Spinner />
  if (recipe === null) return <NotFoundPage what="Dieses Rezept gibt es (auf diesem Gerät) nicht." />
  return <RecipeView key={recipe.id} recipe={recipe} />
}

function RecipeView({ recipe }: { recipe: Recipe }) {
  const images = useRecipeImages(recipe.id) ?? []
  const allCategories = useCategories()
  const [servings, setServings] = useState(recipe.servings)
  const [zoom, setZoom] = useState<LightboxImage>()
  const [printPhoto, setPrintPhoto] = useState(true)
  const [printOriginals, setPrintOriginals] = useState(false)
  const [shareMessage, setShareMessage] = useState<string>()
  const printDialog = useRef<HTMLDialogElement>(null)
  const wake = useWakeLock()

  const factor = recipe.servings && servings ? servings / recipe.servings : 1
  const cover = images.find((i) => i.id === recipe.coverImageId && i.kind === 'foto')
  const originals = images.filter((i) => i.kind === 'original')
  const photos = images.filter((i) => i.kind === 'foto' && i.id !== cover?.id)
  const cats = useMemo(
    () => recipe.categoryIds.map((cid) => allCategories?.find((c) => c.id === cid)).filter((c) => !!c),
    [recipe.categoryIds, allCategories],
  )
  const step = recipe.servings && recipe.servings < 2 ? 0.5 : 1

  const share = async () => {
    const blob = await exportZip([recipe.id])
    const result = await shareOrDownload(blob, backupFileName(recipe), recipe.title)
    if (result === 'downloaded')
      setShareMessage('Datei gespeichert. Die Familie kann sie unter „Sicherung → Einspielen“ übernehmen.')
  }

  const doPrint = () => {
    printDialog.current?.close()
    setTimeout(() => window.print(), 50)
  }

  return (
    <article className="pb-10">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Link to="/" className="btn-ghost -ml-2 px-2" aria-label="Zurück zur Übersicht">
          <BackIcon />
        </Link>
        <div className="ml-auto flex flex-wrap gap-2">
          {wake.supported && (
            <button
              type="button"
              className={`btn-secondary ${wake.active ? 'border-accent text-accent' : ''}`}
              onClick={() => wake.setActive(!wake.active)}
              aria-pressed={wake.active}
              title="Bildschirm bleibt beim Kochen an"
            >
              <SunIcon /> <span className="hidden sm:inline">Kochmodus</span>
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={() => void share()}>
            <ShareIcon /> <span className="hidden sm:inline">Teilen</span>
          </button>
          <button type="button" className="btn-secondary" onClick={() => printDialog.current?.showModal()}>
            <PrinterIcon /> <span className="hidden sm:inline">Drucken</span>
          </button>
          <Link to={`/rezept/${recipe.id}/bearbeiten`} className="btn-primary">
            <PencilIcon /> Bearbeiten
          </Link>
        </div>
      </div>

      {shareMessage && (
        <Notice tone="ok" className="no-print mb-4">
          {shareMessage}
        </Notice>
      )}

      {recipe.status === 'entwurf' && (
        <Notice tone="warn" className="no-print mb-4 flex flex-wrap items-center gap-3">
          <NoteIcon className="shrink-0" />
          <span className="flex-1">Dieses Rezept ist noch nicht (fertig) abgetippt.</span>
          <Link to={`/rezept/${recipe.id}/abtippen`} className="btn-primary min-h-9 py-1 text-sm">
            Jetzt abtippen
          </Link>
        </Notice>
      )}

      <header className="print-stack mb-6 grid gap-5 md:grid-cols-[3fr_2fr] md:items-start">
        <div className="space-y-3">
          <h1 className="text-3xl leading-tight sm:text-4xl">{recipe.title}</h1>
          {recipe.description && <p className="text-lg text-muted">{recipe.description}</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-muted">
            {recipe.totalMinutes || recipe.prepMinutes || recipe.cookMinutes ? (
              <span className="inline-flex items-center gap-1.5">
                <ClockIcon size={18} />
                {[
                  recipe.prepMinutes && `Vorbereitung ${formatMinutes(recipe.prepMinutes)}`,
                  recipe.cookMinutes && `Garen ${formatMinutes(recipe.cookMinutes)}`,
                  recipe.totalMinutes && `gesamt ${formatMinutes(recipe.totalMinutes)}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            ) : null}
            {recipe.difficulty && <span>Aufwand: {recipe.difficulty}</span>}
          </div>
          {cats.length > 0 && (
            <div className="no-print flex flex-wrap gap-2">
              {cats.map((c) => (
                <Link key={c.id} to={`/?kat=${c.id}`} className="chip">
                  {c.name}
                </Link>
              ))}
            </div>
          )}
          {cats.length > 0 && <p className="print-only text-sm text-muted">{cats.map((c) => c.name).join(' · ')}</p>}
        </div>
        {cover && (
          <button
            type="button"
            className={`print-photo ${printPhoto ? 'print-include' : ''} cursor-zoom-in overflow-hidden rounded-xl`}
            onClick={() => setZoom({ imageId: cover.id })}
            aria-label="Foto vergrößern"
          >
            <ImageView imageId={cover.id} variant="full" alt={recipe.title} className="w-full object-cover" />
          </button>
        )}
      </header>

      <div className="print-stack grid gap-8 md:grid-cols-[2fr_3fr]">
        <section className="print-avoid-break">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-2xl">Zutaten</h2>
            {recipe.servings ? (
              <div className="flex items-center gap-1" aria-label="Menge umrechnen">
                <button
                  type="button"
                  className="btn-secondary no-print min-h-9 px-2"
                  onClick={() => setServings((s) => Math.max(step, (s ?? recipe.servings!) - step))}
                  aria-label="Weniger"
                >
                  <MinusIcon size={16} />
                </button>
                <span className="inline-flex min-w-28 items-center justify-center gap-1.5 font-medium">
                  <UsersIcon size={18} className="text-muted" />
                  {formatQty(servings ?? recipe.servings)} {recipe.servingsUnit}
                </span>
                <button
                  type="button"
                  className="btn-secondary no-print min-h-9 px-2"
                  onClick={() => setServings((s) => (s ?? recipe.servings!) + step)}
                  aria-label="Mehr"
                >
                  <PlusIcon size={16} />
                </button>
              </div>
            ) : null}
          </div>
          {factor !== 1 && (
            <p className="no-print mb-2 text-sm text-note">
              Umgerechnet von {formatQty(recipe.servings!)} {recipe.servingsUnit}.{' '}
              <button type="button" className="underline" onClick={() => setServings(recipe.servings)}>
                Zurücksetzen
              </button>
            </p>
          )}
          <IngredientList groups={recipe.ingredients} factor={factor} />
        </section>

        <section>
          <h2 className="mb-3 text-2xl">Zubereitung</h2>
          <StepList steps={recipe.steps} />
        </section>
      </div>

      {recipe.notes && (
        <section className="print-avoid-break mt-8 rounded-xl border border-note/20 bg-note-soft p-4">
          <h2 className="mb-1 text-xl">Tipps & Anmerkungen</h2>
          <p className="whitespace-pre-line">{recipe.notes}</p>
        </section>
      )}

      {photos.length > 0 && (
        <section className="no-print mt-8">
          <h2 className="mb-3 text-xl">Weitere Fotos</h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {photos.map((img) => (
              <button key={img.id} type="button" className="cursor-zoom-in" onClick={() => setZoom({ imageId: img.id })}>
                <ImageView imageId={img.id} alt="" className="aspect-square w-full rounded-lg object-cover" />
              </button>
            ))}
          </div>
        </section>
      )}

      {originals.length > 0 && (
        <section className={`print-originals ${printOriginals ? 'print-include' : ''} mt-8`}>
          <h2 className="mb-3 text-xl">Originalzettel</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {originals.map((img) => (
              <button
                key={img.id}
                type="button"
                className="cursor-zoom-in"
                onClick={() => setZoom({ imageId: img.id })}
                aria-label="Originalzettel vergrößern"
              >
                <ImageView
                  imageId={img.id}
                  variant={printOriginals ? 'full' : 'thumb'}
                  alt="Originalzettel"
                  className="w-full rounded-lg border border-line bg-white"
                />
              </button>
            ))}
          </div>
        </section>
      )}

      <footer className="mt-8 space-y-1 border-t border-line pt-4 text-sm text-muted">
        {recipe.sourceUrl && (
          <p className="break-all">
            Quelle:{' '}
            <a href={recipe.sourceUrl} target="_blank" rel="noreferrer" className="underline">
              {recipe.sourceUrl}
            </a>
          </p>
        )}
        {recipe.tags.length > 0 && <p>Stichwörter: {recipe.tags.join(', ')}</p>}
        <p className="no-print">Zuletzt geändert: {new Date(recipe.updatedAt).toLocaleDateString('de-DE')}</p>
      </footer>

      <Lightbox image={zoom} onClose={() => setZoom(undefined)} />

      <dialog
        ref={printDialog}
        className="m-auto w-[min(92vw,26rem)] rounded-xl border border-line p-5"
        aria-labelledby="druck-titel"
      >
        <h2 id="druck-titel" className="mb-3 text-xl">
          Drucken
        </h2>
        <div className="space-y-3">
          {cover && (
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={printPhoto}
                onChange={(e) => setPrintPhoto(e.target.checked)}
              />
              Foto mitdrucken
            </label>
          )}
          {originals.length > 0 && (
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                className="size-5 accent-accent"
                checked={printOriginals}
                onChange={(e) => setPrintOriginals(e.target.checked)}
              />
              Originalzettel mitdrucken
            </label>
          )}
          {factor !== 1 && <p className="text-sm text-muted">Die umgerechneten Mengen werden gedruckt.</p>}
          <p className="text-sm text-muted">Tipp: Im Druckdialog „Als PDF speichern“ wählen, um eine PDF-Datei zu erhalten.</p>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={() => printDialog.current?.close()}>
            Abbrechen
          </button>
          <button type="button" className="btn-primary" onClick={doPrint}>
            <PrinterIcon /> Drucken
          </button>
        </div>
      </dialog>
    </article>
  )
}
