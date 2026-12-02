import { Link } from 'react-router-dom'
import type { Category, Recipe } from '../data/schema'
import { formatMinutes } from '../lib/parse/duration'
import { recipeMinutes } from '../lib/search'
import { ImageView } from './ImageView'
import { ClockIcon, NoteIcon } from './icons'

export function RecipeCard({ recipe, categories }: { recipe: Recipe; categories: Map<string, Category> }) {
  const minutes = recipeMinutes(recipe)
  const cats = recipe.categoryIds
    .map((id) => categories.get(id))
    .filter((c): c is Category => !!c)
    .slice(0, 3)
  return (
    <Link
      to={`/rezept/${recipe.id}`}
      className="card group flex flex-col overflow-hidden transition-shadow hover:shadow-md"
      data-testid="recipe-card"
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-accent-soft">
        {recipe.coverImageId ? (
          <ImageView
            imageId={recipe.coverImageId}
            alt=""
            className="size-full object-cover transition-transform group-hover:scale-[1.02]"
            loading="lazy"
          />
        ) : (
          <div className="flex size-full items-center justify-center font-serif text-5xl text-accent/40">
            {recipe.title.charAt(0).toUpperCase()}
          </div>
        )}
        {recipe.status === 'entwurf' && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-note-soft px-2.5 py-0.5 text-xs font-semibold text-note">
            <NoteIcon size={13} /> Noch abtippen
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <h2 className="font-serif text-lg leading-snug">{recipe.title}</h2>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
          {minutes !== undefined && (
            <span className="inline-flex items-center gap-1">
              <ClockIcon size={14} /> {formatMinutes(minutes)}
            </span>
          )}
          {cats.map((c) => (
            <span key={c.id}>{c.name}</span>
          ))}
        </div>
      </div>
    </Link>
  )
}
