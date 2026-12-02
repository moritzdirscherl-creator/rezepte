import { useNavigate, useParams } from 'react-router-dom'
import { TrashIcon } from '../components/icons'
import { RecipeEditor } from '../components/RecipeEditor'
import { PageHeader, Spinner } from '../components/ui'
import { deleteRecipe, useRecipe, useRecipeImages } from '../data/recipes'
import { NotFoundPage } from './NotFoundPage'

export function EditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const recipe = useRecipe(id)
  const images = useRecipeImages(id)
  if (recipe === undefined || images === undefined) return <Spinner />
  if (recipe === null) return <NotFoundPage what="Dieses Rezept gibt es (auf diesem Gerät) nicht." />

  const remove = async () => {
    if (!window.confirm(`„${recipe.title}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.`)) return
    await deleteRecipe(recipe.id)
    navigate('/', { replace: true })
  }

  return (
    <>
      <PageHeader
        title="Rezept bearbeiten"
        back={`/rezept/${recipe.id}`}
        actions={
          <button type="button" className="btn-danger" onClick={() => void remove()}>
            <TrashIcon /> Löschen
          </button>
        }
      />
      <RecipeEditor
        key={recipe.id}
        recipeId={recipe.id}
        initialFields={recipe}
        initialImages={images}
        initialCoverId={recipe.coverImageId}
        onSaved={(savedId) => navigate(`/rezept/${savedId}`, { replace: true })}
        onCancel={() => navigate(`/rezept/${recipe.id}`)}
      />
    </>
  )
}
