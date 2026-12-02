# Familien-Rezepte

Web-App, um die handschriftlichen Rezepte von Papa und der Familie zu digitalisieren, dazu Rezepte aus dem Internet. Die Rezepte lassen sich ordnen, durchsuchen und drucken.

**App öffnen:** https://moritzdirscherl-creator.github.io/rezepte/

## Was die App kann (Stufe 1)

- **Zettel digitalisieren:** Den Zettel fotografieren und den Text mit Google Lens / Keep (Android) oder Live Text (iPhone) kopieren. In der App einfügen und die Zeilen per Antippen als Titel, Zutat, Schritt oder Notiz zuordnen. Danach prüfen und speichern. Das Originalfoto bleibt beim Rezept.
- **Viele Zettel auf einmal:** Erst nur fotografieren. Jeder Zettel wird ein Entwurf unter „Noch abzutippen“.
- **Text einfügen:** zum Beispiel aus WhatsApp, einer E-Mail oder von einer Webseite.
- **Aus dem Internet:** Rezepttext kopieren und einfügen. Am Computer gibt es einen Lesezeichen-Helfer, der die strukturierten Rezeptdaten (JSON-LD) großer Rezeptseiten mit einem Klick übernimmt.
- **Rezepte bearbeiten:**
  - Zutaten tippt man frei ein, eine pro Zeile, z. B. „200 g Mehl“. Die App erkennt Menge, Einheit und Zutat.
  - Gruppen werden mit Doppelpunkt angelegt, z. B. „Für den Teig:“.
- **Ordnen und finden:**
  - Kategorien nach Gang, Ernährung, Anlass, Saison, Küche und „Von wem“
  - Stichwörter
  - Tippfehlertolerante Suche, z. B. findet „kase“ auch „Käse“
  - Filter nach Zeit und Status
- **Ansehen und Kochen:**
  - Portionen umrechnen
  - Kochmodus, bei dem der Bildschirm anbleibt
  - Originalzettel in Großansicht
- **Drucken:** Saubere A4-Druckansicht, wahlweise mit Foto und Originalzettel. Über „Als PDF speichern“ im Druckdialog entsteht eine PDF.
- **Teilen auf Android:** Als App installiert erscheint „Rezepte“ im Teilen-Menü. Links und Texte lassen sich direkt hineinschicken.
- **Sicherung und Teilen:**
  - Alle Rezepte mit Bildern als ZIP-Datei sichern oder per WhatsApp/Drive verschicken.
  - Das Einspielen führt die Daten zusammen: Die neuere Fassung gewinnt, gleichnamige Kategorien werden zusammengelegt.

### Wichtig: Wo liegen die Daten?

In Stufe 1 gibt es keinen Server. Die Rezepte liegen **nur im Browser des jeweiligen Geräts** (IndexedDB).

- Regelmäßig unter **Sicherung** eine ZIP-Datei erstellen. Die App erinnert nach 14 Tagen daran.
- Auf dem iPhone die App **zum Home-Bildschirm hinzufügen**. Sonst kann Safari die Daten nach 7 Tagen ohne Besuch löschen.
- Die Familie tauscht Rezepte über die Sicherungsdatei aus. Eine gemeinsame Sammlung mit Logins kommt in Stufe 2.

## Entwicklung

```bash
npm install
npm run dev        # Entwicklungsserver
npm test           # Unit-Tests (Parser, Suche, Datenbank, Sicherung)
npm run e2e        # Browser-Tests mit Playwright (baut vorher die App)
npm run lint
npm run build      # Produktions-Build nach dist/
```

**Technik:**
- Vite, React, TypeScript und Tailwind CSS
- Dexie (IndexedDB) als Speicher
- MiniSearch für die Suche, Zod für die Datenformate
- fflate für den ZIP-Export
- vite-plugin-pwa für Installation, Offline-Betrieb und Share Target

**Wichtige Ordner:**

| Pfad | Inhalt |
| --- | --- |
| `src/lib/parse/` | Zutaten-Parser, Text → Rezept (Zeilen-Zuordnung), JSON-LD, Zeitangaben |
| `src/data/` | Datenmodell (`schema.ts`), Datenbank, Rezepte, Kategorien, Sicherung |
| `src/routes/` | Seiten der App |
| `src/components/` | Editor, Zeilen-Zuordnung, Bildanzeige usw. |
| `e2e/` | Playwright-Tests |
| `scripts/` | Icons und Testbild erzeugen |

**Deployment:** Jeder Push auf `main` testet und baut die App. Danach veröffentlicht `.github/workflows/deploy.yml` sie auf GitHub Pages. Dafür muss unter *Settings → Pages → Source* „GitHub Actions“ eingestellt sein.

Für ein anderes Hosting baut man mit `VITE_BASE=/ npm run build`.

## Wie es weitergeht

1. **Stufe 2, gemeinsame Familien-Sammlung:**
   - Kleines PHP-Backend mit MariaDB auf dem eigenen Hostpoint-Webhosting
   - Logins für alle Familienmitglieder
   - Echter Link-Import, bei dem der Server die Webseite abruft
   - Die Datenschicht in `src/data/` wird dafür auf eine API umgestellt. Die vorhandenen Rezepte kommen per Sicherungsdatei herüber.
2. **Texterkennung in der App:** Google Cloud Vision mit 1.000 Erkennungen pro Monat gratis und gedeckeltem Kontingent.
3. **Kochbuch als PDF:** Rezepte auswählen, dann entsteht ein Buch mit Deckblatt, Inhaltsverzeichnis und Kapiteln.
4. **Native App:** Capacitor mit Texterkennung direkt auf dem Gerät.
