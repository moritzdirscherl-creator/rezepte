import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { DownloadIcon, ShareIcon, TrashIcon, UploadIcon } from '../components/icons'
import { Notice, PageHeader } from '../components/ui'
import { backupFileName, exportZip, importZip, type ImportResult } from '../data/backup'
import { db, getMeta, requestPersistence } from '../data/db'
import { canPromptInstall, isStandalone, onInstallChange, promptInstall } from '../lib/install'
import { canShareFiles, downloadBlob, shareOrDownload } from '../lib/share'

function formatBytes(n: number) {
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`
  if (n < 1024 ** 3) return `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
  return `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} GB`
}

export function BackupPage() {
  const lastBackup = useLiveQuery(() => getMeta<string>('lastBackupAt'), [])
  const counts = useLiveQuery(async () => ({ recipes: await db.recipes.count(), images: await db.images.count() }), [])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string }>()
  const [storage, setStorage] = useState<{ usage?: number; quota?: number; persisted?: boolean }>({})
  const fileInput = useRef<HTMLInputElement>(null)
  const installable = useSyncExternalStore(onInstallChange, canPromptInstall)
  const shareSupported = canShareFiles()

  const [storageVersion, setStorageVersion] = useState(0)
  const refreshStorage = () => setStorageVersion((v) => v + 1)
  useEffect(() => {
    let live = true
    const load = async () => {
      const estimate = await navigator.storage?.estimate?.()
      const persisted = await navigator.storage?.persisted?.()
      if (live) setStorage({ usage: estimate?.usage, quota: estimate?.quota, persisted })
    }
    void load()
    return () => {
      live = false
    }
  }, [counts, storageVersion])

  const run = async (task: () => Promise<void>) => {
    setBusy(true)
    setMessage(undefined)
    try {
      await task()
    } catch (e) {
      setMessage({ tone: 'error', text: e instanceof Error ? e.message : 'Unbekannter Fehler' })
    } finally {
      setBusy(false)
    }
  }

  const exportAll = (share: boolean) =>
    run(async () => {
      const blob = await exportZip()
      const name = backupFileName()
      if (share) {
        const r = await shareOrDownload(blob, name, 'Familien-Rezepte')
        if (r !== 'cancelled') setMessage({ tone: 'ok', text: 'Sicherung erstellt.' })
      } else {
        downloadBlob(blob, name)
        setMessage({ tone: 'ok', text: `Sicherung „${name}“ wurde heruntergeladen.` })
      }
    })

  const importFile = (file: File) =>
    run(async () => {
      const r: ImportResult = await importZip(file)
      const parts = [
        r.added && `${r.added} neu`,
        r.updated && `${r.updated} aktualisiert`,
        r.skipped && `${r.skipped} unverändert`,
        r.categoriesAdded && `${r.categoriesAdded} neue Kategorien`,
      ].filter(Boolean)
      setMessage({ tone: 'ok', text: `Eingespielt: ${parts.join(', ') || 'nichts Neues'}.` })
    })

  const wipe = async () => {
    if (!window.confirm('Wirklich ALLE Rezepte und Bilder auf diesem Gerät löschen?')) return
    if (!window.confirm('Ganz sicher? Ohne Sicherung sind die Daten verloren.')) return
    await db.delete()
    // Ohne Hash neu laden: eine echte Navigation zur Startseite (kein Zwischenzustand im alten Tab)
    window.location.replace(window.location.pathname)
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader
        title="Sicherung & Teilen"
        subtitle="Die Rezepte liegen nur auf diesem Gerät. Mit einer Sicherungsdatei bleiben sie erhalten – und die Familie kann sie übernehmen."
      />

      {message && <Notice tone={message.tone}>{message.text}</Notice>}

      <section className="card space-y-3 p-4">
        <h2 className="text-xl">Sicherung erstellen</h2>
        <p className="text-muted">
          {counts ? `${counts.recipes} Rezepte und ${counts.images} Bilder` : '…'} in einer ZIP-Datei.{' '}
          {lastBackup
            ? `Letzte Sicherung: ${new Date(lastBackup).toLocaleString('de-DE', { dateStyle: 'medium', timeStyle: 'short' })}.`
            : 'Noch keine Sicherung erstellt.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void exportAll(false)}>
            <DownloadIcon /> Sicherung herunterladen
          </button>
          {shareSupported && (
            <button type="button" className="btn-secondary" disabled={busy} onClick={() => void exportAll(true)}>
              <ShareIcon /> Teilen (z. B. WhatsApp, Drive)
            </button>
          )}
        </div>
        <p className="text-sm text-muted">
          Tipp: Die Datei z. B. in Google Drive, iCloud oder per Mail an dich selbst ablegen. Einzelne Rezepte lassen sich
          auf der Rezeptseite über „Teilen“ verschicken.
        </p>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-xl">Sicherung einspielen</h2>
        <p className="text-muted">
          Übernimmt Rezepte aus einer Sicherungsdatei – auch von anderen Familienmitgliedern. Vorhandene Rezepte werden
          nur ersetzt, wenn die Datei eine neuere Fassung enthält.
        </p>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
          <UploadIcon /> Datei auswählen
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".zip,application/zip"
          className="hidden"
          data-testid="import-input"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void importFile(file)
            e.target.value = ''
          }}
        />
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="text-xl">Speicher auf diesem Gerät</h2>
        {storage.usage !== undefined && (
          <p>
            Belegt: <strong>{formatBytes(storage.usage)}</strong>
            {storage.quota ? ` von etwa ${formatBytes(storage.quota)} verfügbar` : ''}
          </p>
        )}
        {storage.persisted ? (
          <Notice tone="ok">Der Browser hat zugesagt, die Daten nicht automatisch zu löschen.</Notice>
        ) : (
          <>
            <Notice tone="warn">
              Der Browser könnte die Daten bei Platzmangel löschen. Safari auf dem iPhone löscht Website-Daten nach 7 Tagen
              ohne Besuch – <strong>als App auf dem Home-Bildschirm installiert</strong> passiert das nicht.
            </Notice>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void requestPersistence().then(() => refreshStorage())}
            >
              Dauerhaft speichern anfragen
            </button>
          </>
        )}
      </section>

      {!isStandalone() && (
        <section className="card space-y-3 p-4">
          <h2 className="text-xl">Als App installieren</h2>
          {installable ? (
            <button type="button" className="btn-primary" onClick={() => void promptInstall()}>
              Jetzt installieren
            </button>
          ) : (
            <ul className="list-disc space-y-1 pl-5 text-[15px]">
              <li>
                <strong>Android (Chrome):</strong> Menü ⋮ → „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.
              </li>
              <li>
                <strong>iPhone (Safari):</strong> Teilen-Symbol → „Zum Home-Bildschirm“.
              </li>
            </ul>
          )}
          <p className="text-sm text-muted">
            Installiert startet die App wie jede andere, funktioniert offline und auf Android erscheint sie im „Teilen“-Menü
            – so lassen sich Links und Texte direkt hineinschicken.
          </p>
        </section>
      )}

      <section className="card space-y-3 border-red-200 p-4">
        <h2 className="text-xl text-red-900">Alles löschen</h2>
        <p className="text-muted">Entfernt alle Rezepte, Bilder und Kategorien von diesem Gerät.</p>
        <button type="button" className="btn-danger" onClick={() => void wipe()}>
          <TrashIcon /> Alle Daten auf diesem Gerät löschen
        </button>
      </section>
    </div>
  )
}
