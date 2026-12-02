import { createHashRouter, RouterProvider } from 'react-router-dom'
import { Layout } from './components/Layout'
import { BackupPage } from './routes/BackupPage'
import { CategoriesPage } from './routes/CategoriesPage'
import { EditPage } from './routes/EditPage'
import { ImportPage } from './routes/ImportPage'
import { ListPage } from './routes/ListPage'
import { ManualPage } from './routes/ManualPage'
import { NewPage } from './routes/NewPage'
import { NotFoundPage } from './routes/NotFoundPage'
import { QuickPhotosPage } from './routes/QuickPhotosPage'
import { RecipePage } from './routes/RecipePage'
import { SharePage } from './routes/SharePage'

// HashRouter: funktioniert auf GitHub Pages ohne Server-Konfiguration (…/rezepte/#/rezept/123).
const router = createHashRouter([
  {
    element: <Layout />,
    children: [
      { path: '/', element: <ListPage /> },
      { path: '/rezept/:id', element: <RecipePage /> },
      { path: '/rezept/:id/bearbeiten', element: <EditPage /> },
      { path: '/rezept/:id/abtippen', element: <ImportPage mode="abtippen" /> },
      { path: '/neu', element: <NewPage /> },
      { path: '/neu/manuell', element: <ManualPage /> },
      { path: '/neu/zettel', element: <ImportPage mode="zettel" /> },
      { path: '/neu/text', element: <ImportPage mode="text" /> },
      { path: '/neu/link', element: <ImportPage mode="link" /> },
      { path: '/neu/fotos', element: <QuickPhotosPage /> },
      { path: '/teilen', element: <SharePage /> },
      { path: '/kategorien', element: <CategoriesPage /> },
      { path: '/sicherung', element: <BackupPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function App() {
  return <RouterProvider router={router} />
}
