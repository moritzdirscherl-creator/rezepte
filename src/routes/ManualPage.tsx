import { useNavigate } from 'react-router-dom'
import { RecipeEditor } from '../components/RecipeEditor'
import { PageHeader } from '../components/ui'
import { emptyRecipeFields } from '../data/schema'

export function ManualPage() {
  const navigate = useNavigate()
  return (
    <>
      <PageHeader title="Rezept eintippen" back="/neu" />
      <RecipeEditor
        initialFields={emptyRecipeFields()}
        initialImages={[]}
        onSaved={(id) => navigate(`/rezept/${id}`, { replace: true })}
        onCancel={() => navigate('/neu')}
      />
    </>
  )
}
