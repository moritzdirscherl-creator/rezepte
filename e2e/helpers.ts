import { expect, type Page } from '@playwright/test'
import { fileURLToPath } from 'node:url'

export const ZETTEL = fileURLToPath(new URL('./fixtures/zettel.jpg', import.meta.url))

export const LENS_TEXT = `Gulasch (für 6 Personen)
1 kg Rindfleisch
500 g Zwiebeln
2 EL Paprika edelsüß
Salz, Pfeffer, Kümmel
Zwiebeln in Würfel schneiden und in
Schmalz goldbraun anbraten.
Fleisch dazu, 2 Std. schmoren.
Tipp: am nächsten Tag schmeckt es besser!`

/** Legt über das Formular ein Rezept an und landet auf der Rezeptseite. */
export async function createRecipe(
  page: Page,
  { title, ingredients, steps, categories = [] }: { title: string; ingredients: string; steps: string; categories?: string[] },
) {
  await page.goto('./#/neu/manuell')
  await page.getByLabel('Titel *').fill(title)
  await page.getByLabel('Menge', { exact: true }).fill('4')
  await page.getByLabel('Zutaten', { exact: true }).fill(ingredients)
  await page.getByLabel('Zubereitung', { exact: true }).fill(steps)
  for (const c of categories) await page.getByRole('button', { name: c, exact: true }).click()
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

export async function screenshot(page: Page, name: string) {
  await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true })
}
