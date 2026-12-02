import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { BookIcon, PlusIcon, ShieldIcon, TagIcon } from './icons'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-[15px] font-medium sm:px-3 ${
    isActive ? 'bg-accent-soft text-accent' : 'text-ink hover:bg-accent-soft'
  }`

export function Layout() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4 py-2">
          <NavLink
            to="/"
            aria-label="Familien-Rezepte – Startseite"
            className="mr-auto flex items-center gap-2 py-1 font-serif text-xl font-semibold text-accent"
          >
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="size-8" />
            <span className="sm:hidden">Rezepte</span>
            <span className="hidden sm:inline">Familien-Rezepte</span>
          </NavLink>
          <nav className="flex items-center gap-1" aria-label="Hauptnavigation">
            <NavLink to="/" end className={navClass} aria-label="Rezepte">
              <BookIcon size={18} />
              <span className="hidden sm:inline">Rezepte</span>
            </NavLink>
            <NavLink to="/kategorien" className={navClass} aria-label="Kategorien">
              <TagIcon size={18} />
              <span className="hidden sm:inline">Kategorien</span>
            </NavLink>
            <NavLink to="/sicherung" className={navClass} aria-label="Sicherung">
              <ShieldIcon size={18} />
              <span className="hidden sm:inline">Sicherung</span>
            </NavLink>
            <NavLink to="/neu" className="btn-primary ml-1 min-h-10 px-3">
              <PlusIcon size={18} /> Neu
            </NavLink>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-5">
        <Outlet />
      </main>
    </div>
  )
}
