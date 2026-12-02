import { expect, test } from '@playwright/test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createRecipe, LENS_TEXT, screenshot, ZETTEL } from './helpers'

test('Willkommensseite beim ersten Start @handy', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Willkommen bei den Familien-Rezepten' })).toBeVisible()
  await screenshot(page, `willkommen-${test.info().project.name}`)
})

test('Rezept anlegen, ansehen, umrechnen, suchen und filtern', async ({ page }) => {
  await createRecipe(page, {
    title: 'Papas Gulasch',
    ingredients: '1 kg Rindfleisch\n500 g Zwiebeln\n2 EL Paprika\nSalz',
    steps: 'Zwiebeln anbraten.\nFleisch dazu und 2 Std. schmoren.',
    categories: ['Hauptgericht', 'Papa'],
  })
  const zutaten = page.locator('section', { has: page.getByRole('heading', { name: 'Zutaten' }) })
  await expect(zutaten.getByText('1 kg')).toBeVisible()
  await expect(zutaten.getByText('Rindfleisch')).toBeVisible()
  await expect(page.getByText('Fleisch dazu und 2 Std. schmoren.')).toBeVisible()

  // Portionen umrechnen: 4 → 6 Personen
  await page.getByRole('button', { name: 'Mehr' }).click()
  await page.getByRole('button', { name: 'Mehr' }).click()
  await expect(zutaten.getByText('1½ kg')).toBeVisible()
  await expect(zutaten.getByText('750 g')).toBeVisible()
  await expect(zutaten.getByText('3 EL')).toBeVisible()

  await createRecipe(page, {
    title: 'Omas Käsekuchen',
    ingredients: 'Für den Boden:\n200 g Mehl\n\nFüllung:\n1 kg Quark',
    steps: 'Boden backen.\nFüllung drauf.',
    categories: ['Kuchen & Torten', 'Oma'],
  })

  await page.getByRole('link', { name: 'Familien-Rezepte' }).click()
  await expect(page.getByTestId('recipe-card')).toHaveCount(2)
  await screenshot(page, 'liste')

  const search = page.getByPlaceholder('Suchen: Titel, Zutat, Kategorie …')
  await search.fill('kase')
  await expect(page.getByTestId('recipe-card')).toHaveCount(1)
  await expect(page.getByTestId('recipe-card')).toContainText('Omas Käsekuchen')
  await search.fill('rindfleisch')
  await expect(page.getByTestId('recipe-card')).toContainText('Papas Gulasch')
  await search.fill('')

  await page.getByRole('button', { name: 'Filter' }).click()
  await page.locator('#filter-panel').getByRole('button', { name: 'Papa', exact: true }).click()
  await expect(page.getByTestId('recipe-card')).toHaveCount(1)
  await expect(page).toHaveURL(/kat=von-papa/)
  await page.locator('#filter-panel').getByRole('button', { name: 'Oma', exact: true }).click()
  await expect(page.getByTestId('recipe-card')).toHaveCount(2)
})

test('Zettel: Foto, Lens-Text, Zeilen zuordnen, speichern @handy', async ({ page }) => {
  await page.goto('./#/neu/zettel')
  await page.getByTestId('gallery-input').setInputFiles(ZETTEL)
  await expect(page.getByRole('img', { name: 'Zettel' })).toBeVisible()
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()

  await page.getByLabel('Rezepttext').fill(LENS_TEXT)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()

  const lines = page.getByTestId('assign-line')
  await expect(lines).toHaveCount(8)
  await expect(lines.nth(0)).toHaveAttribute('data-role', 'titel')
  await expect(lines.nth(1)).toHaveAttribute('data-role', 'zutat')
  await expect(lines.nth(5)).toContainText('Zwiebeln in Würfel schneiden und in Schmalz goldbraun anbraten.')
  await expect(lines.nth(5)).toHaveAttribute('data-role', 'schritt')
  await expect(lines.nth(7)).toHaveAttribute('data-role', 'notiz')
  await screenshot(page, `zuordnung-${test.info().project.name}`)

  // Rolle von Hand ändern: „Salz, Pfeffer, Kümmel“ ist schon Zutat – testweise auf Notiz und zurück
  await lines.nth(4).getByRole('radio', { name: 'Notiz' }).click()
  await expect(lines.nth(4)).toHaveAttribute('data-role', 'notiz')
  await lines.nth(4).getByRole('radio', { name: 'Zutat' }).click()

  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await expect(page.getByLabel('Titel *')).toHaveValue('Gulasch')
  await expect(page.getByLabel('Menge', { exact: true })).toHaveValue('6')
  await screenshot(page, `editor-zettel-${test.info().project.name}`)
  await page.getByRole('button', { name: 'Speichern' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Gulasch' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Originalzettel' })).toBeVisible()
  await expect(page.getByText('Tipp: am nächsten Tag schmeckt es besser!')).toBeVisible()
  await screenshot(page, `rezept-${test.info().project.name}`)
})

test('Viele Zettel auf einmal, später abtippen', async ({ page }) => {
  await page.goto('./#/neu/fotos')
  await page.getByRole('button', { name: 'Papa', exact: true }).click()
  await page.getByTestId('gallery-input').setInputFiles([ZETTEL, ZETTEL])
  await expect(page.getByText('2 Zettel gespeichert')).toBeVisible()
  await page.getByRole('link', { name: 'Zu den Entwürfen' }).click()
  await expect(page.getByTestId('recipe-card')).toHaveCount(2)
  await expect(page.getByRole('button', { name: /Noch abzutippen \(2\)/ })).toBeVisible()

  await page.getByTestId('recipe-card').first().click()
  await page.getByRole('link', { name: 'Jetzt abtippen' }).click()
  await page.getByLabel('Rezepttext').fill(LENS_TEXT)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await expect(page.getByLabel('Titel *')).toHaveValue('Gulasch')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gulasch' })).toBeVisible()
  await expect(page.getByText('noch nicht (fertig) abgetippt')).toHaveCount(0)

  await page.getByRole('link', { name: 'Familien-Rezepte' }).click()
  await expect(page.getByRole('button', { name: /Noch abzutippen \(1\)/ })).toBeVisible()
})

test('Teilen-Ziel: geteilter Text und geteilter Link', async ({ page }) => {
  await page.goto(`./?title=Rezept&text=${encodeURIComponent(LENS_TEXT)}`)
  await expect(page).toHaveURL(/#\/neu\/text/)
  await expect(page.getByLabel('Rezepttext')).toHaveValue(/Gulasch \(für 6 Personen\)/)

  await page.goto(`./?text=${encodeURIComponent('Schau mal https://www.chefkoch.de/rezepte/123/gulasch.html')}`)
  await expect(page).toHaveURL(/#\/neu\/link/)
  await expect(page.getByLabel('Link zum Rezept')).toHaveValue('https://www.chefkoch.de/rezepte/123/gulasch.html')
})

test('Lesezeichen-Helfer übergibt Rezeptdaten von einer Webseite', async ({ page }) => {
  const payload = {
    r: {
      '@type': 'Recipe',
      name: 'Zwetschgendatschi',
      recipeYield: '1 Blech',
      prepTime: 'PT30M',
      cookTime: 'PT40M',
      recipeCategory: 'Kuchen',
      recipeIngredient: ['500 g Mehl', '2 kg Zwetschgen', '1 Würfel Hefe'],
      recipeInstructions: [{ '@type': 'HowToStep', text: 'Hefeteig zubereiten.' }, { '@type': 'HowToStep', text: 'Zwetschgen drauf und backen.' }],
    },
    u: 'https://example.org/datschi',
  }
  const b64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64')
  await page.goto(`./#/neu/link?daten=${encodeURIComponent(b64)}`)
  await expect(page.getByLabel('Titel *')).toHaveValue('Zwetschgendatschi')
  await expect(page.getByLabel('Gesamt (Min.)')).toHaveValue('70')
  await expect(page.getByLabel('Quelle (Link)')).toHaveValue('https://example.org/datschi')
  await expect(page.getByRole('button', { name: 'Kuchen & Torten' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Zwetschgendatschi' })).toBeVisible()
  await expect(page.getByText('2 kg')).toBeVisible()
})

test('Druckansicht blendet Bedienelemente aus', async ({ page }) => {
  await createRecipe(page, {
    title: 'Linsensuppe',
    ingredients: '250 g Linsen\n1 Bund Suppengrün\n1 l Brühe\n2 Würstchen\nEssig',
    steps: 'Gemüse würfeln.\nAlles 30 Minuten köcheln.\nMit Essig abschmecken.',
  })
  await page.emulateMedia({ media: 'print' })
  await expect(page.getByRole('link', { name: 'Bearbeiten' })).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: 'Linsensuppe' })).toBeVisible()
  await screenshot(page, 'druck')
  await page.emulateMedia({ media: 'screen' })
  await expect(page.getByRole('link', { name: 'Bearbeiten' })).toBeVisible()
})

test('Sicherung: exportieren, alles löschen, wieder einspielen', async ({ page }) => {
  await page.goto('./#/neu/zettel')
  await page.getByTestId('gallery-input').setInputFiles(ZETTEL)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByLabel('Rezepttext').fill(LENS_TEXT)
  await page.getByRole('button', { name: 'Weiter', exact: true }).click()
  await page.getByRole('button', { name: 'Weiter zum Prüfen' }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gulasch' })).toBeVisible()

  await page.goto('./#/sicherung')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Sicherung herunterladen' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^familien-rezepte-\d{4}-\d{2}-\d{2}\.zip$/)
  // Pfad ohne Umlaute: Playwright kann Dateien aus Ordnern mit „ö“ im Namen nicht hochladen.
  const file = join(tmpdir(), `sicherung-${Date.now()}.zip`)
  await download.saveAs(file)

  page.on('dialog', (d) => void d.accept())
  await page.getByRole('button', { name: 'Alle Daten auf diesem Gerät löschen' }).click()
  await expect(page.getByRole('heading', { name: 'Willkommen bei den Familien-Rezepten' })).toBeVisible()

  await page.goto('./#/sicherung')
  await page.getByTestId('import-input').setInputFiles(file)
  await expect(page.getByText('Eingespielt: 1 neu')).toBeVisible()
  await page.goto('./')
  await expect(page.getByTestId('recipe-card')).toHaveCount(1)
  await page.getByTestId('recipe-card').click()
  await expect(page.getByRole('heading', { name: 'Originalzettel' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'Originalzettel' })).toBeVisible()
})
