import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckIcon } from '../components/icons'
import { PhotoInput } from '../components/PhotoInput'
import { Notice, PageHeader } from '../components/ui'
import { useCategories } from '../data/categories'
import type { ImageDraft } from '../data/recipes'
import { saveRecipe } from '../data/recipes'
import { emptyRecipeFields } from '../data/schema'

/** Rezeptkiste digitalisieren: viele Zettel fotografieren, abgetippt wird später. */
export function QuickPhotosPage() {
  const categories = useCategories() ?? []
  const people = categories.filter((c) => c.group === 'von')
  const [person, setPerson] = useState<string>()
  const [saved, setSaved] = useState(0)
  const [saving, setSaving] = useState(false)

  const save = async (images: ImageDraft[]) => {
    setSaving(true)
    const date = new Date().toLocaleDateString('de-DE')
    let n = saved
    for (const image of images) {
      n++
      await saveRecipe({
        fields: {
          ...emptyRecipeFields(),
          title: `Zettel vom ${date} (${n})`,
          status: 'entwurf',
          sourceType: 'zettel',
          categoryIds: person ? [person] : [],
        },
        images: [image],
      })
      setSaved(n)
    }
    setSaving(false)
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="Viele Zettel auf einmal"
        back="/neu"
        subtitle="Jeder Zettel wird ein eigenes Rezept mit dem Vermerk „Noch abzutippen“. So ist nichts verloren, und abgetippt wird in Ruhe später."
      />
      {people.length > 0 && (
        <fieldset>
          <legend className="label">Von wem sind die Zettel? (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {people.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`chip ${person === c.id ? 'chip-active' : ''}`}
                aria-pressed={person === c.id}
                onClick={() => setPerson(person === c.id ? undefined : c.id)}
              >
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <PhotoInput
        kind="original"
        onAdded={(images) => void save(images)}
        cameraLabel="Zettel fotografieren"
        galleryLabel="Mehrere Fotos wählen"
      />
      {saving && <p className="text-muted">Speichere …</p>}
      {saved > 0 && (
        <Notice tone="ok" className="flex flex-wrap items-center gap-3">
          <CheckIcon />
          <span className="flex-1">
            {saved} {saved === 1 ? 'Zettel' : 'Zettel'} gespeichert. Einfach weiter fotografieren oder später abtippen.
          </span>
          <Link to="/?status=entwurf" className="btn-secondary min-h-9 py-1 text-sm">
            Zu den Entwürfen
          </Link>
        </Notice>
      )}
    </div>
  )
}
