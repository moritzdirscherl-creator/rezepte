/** Kurzanleitung: Text aus einem Foto mit Bordmitteln des Handys erkennen lassen. */
export function LensHelp({ open = false }: { open?: boolean }) {
  return (
    <details open={open} className="rounded-xl border border-line bg-white p-4">
      <summary className="cursor-pointer font-medium">So holst du den Text vom Zettel (kostenlos)</summary>
      <div className="mt-3 grid gap-4 text-[15px] sm:grid-cols-2">
        <div>
          <h3 className="mb-1 font-sans text-base font-semibold">Android – Google Lens</h3>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Google-App oder Kamera öffnen und auf das Lens-Symbol tippen.</li>
            <li>Zettel fotografieren (oder Foto aus der Galerie wählen).</li>
            <li>
              Unten auf <strong>„Text“</strong> tippen, dann <strong>„Alles auswählen“</strong> und{' '}
              <strong>„Kopieren“</strong>.
            </li>
            <li>Hier auf „Aus Zwischenablage einfügen“ tippen.</li>
          </ol>
          <p className="mt-2 text-muted">
            Alternative: In <strong>Google Keep</strong> ein Bild einfügen, dann im Menü <strong>„Bildtext erfassen“</strong>.
          </p>
        </div>
        <div>
          <h3 className="mb-1 font-sans text-base font-semibold">iPhone – Live Text</h3>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Zettel mit der Kamera fotografieren und das Foto in der Fotos-App öffnen.</li>
            <li>
              Unten rechts auf das <strong>Text-Symbol</strong> (Rahmen mit Zeilen) tippen.
            </li>
            <li>
              <strong>„Alle auswählen“</strong> und <strong>„Kopieren“</strong>.
            </li>
            <li>Hier in das Textfeld tippen und „Einsetzen“ wählen.</li>
          </ol>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted">
        Unleserliche Stellen einfach im nächsten Schritt korrigieren – das Foto liegt beim Bearbeiten daneben.
      </p>
    </details>
  )
}
