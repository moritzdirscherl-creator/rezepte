import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CameraIcon, LinkIcon, PencilIcon, PhotosIcon, TextIcon } from '../components/icons'
import { PageHeader } from '../components/ui'

function Choice({ to, icon, title, text }: { to: string; icon: ReactNode; title: string; text: string }) {
  return (
    <Link to={to} className="card flex items-start gap-4 p-4 transition-colors hover:border-accent">
      <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
        {icon}
      </span>
      <span>
        <span className="block text-lg font-semibold">{title}</span>
        <span className="block text-muted">{text}</span>
      </span>
    </Link>
  )
}

export function NewPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Neues Rezept" subtitle="Wie kommt das Rezept in die Sammlung?" />
      <div className="grid gap-3">
        <Choice
          to="/neu/zettel"
          icon={<CameraIcon size={26} />}
          title="Zettel abfotografieren"
          text="Foto speichern und den Text mit Google Lens oder Live Text übernehmen."
        />
        <Choice
          to="/neu/fotos"
          icon={<PhotosIcon size={26} />}
          title="Viele Zettel auf einmal"
          text="Erst nur fotografieren – abgetippt wird später nach und nach."
        />
        <Choice
          to="/neu/text"
          icon={<TextIcon size={26} />}
          title="Text einfügen"
          text="Aus WhatsApp, E-Mail oder einem Dokument."
        />
        <Choice
          to="/neu/link"
          icon={<LinkIcon size={26} />}
          title="Aus dem Internet"
          text="Rezept von einer Webseite übernehmen."
        />
        <Choice
          to="/neu/manuell"
          icon={<PencilIcon size={26} />}
          title="Selbst eintippen"
          text="Leeres Formular ausfüllen."
        />
      </div>
    </div>
  )
}
