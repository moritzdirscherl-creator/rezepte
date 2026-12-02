import type { RecipeFields, Step } from '../../data/schema'
import { emptyRecipeFields } from '../../data/schema'
import { parseDurationMinutes } from './duration'
import { parseIngredientLine } from './ingredient'

type Json = unknown
type JsonObject = Record<string, Json>

function isObject(v: Json): v is JsonObject {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function hasType(node: JsonObject, type: string): boolean {
  const t = node['@type']
  if (typeof t === 'string') return t === type || t.endsWith(`/${type}`)
  if (Array.isArray(t)) return t.some((x) => typeof x === 'string' && (x === type || x.endsWith(`/${type}`)))
  return false
}

/** Sucht einen schema.org/Recipe-Knoten in beliebig verschachtelten JSON-LD-Daten. */
export function findRecipeNode(data: Json, depth = 0): JsonObject | undefined {
  if (depth > 8 || data == null) return undefined
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = findRecipeNode(item, depth + 1)
      if (found) return found
    }
    return undefined
  }
  if (!isObject(data)) return undefined
  if (hasType(data, 'Recipe')) return data
  for (const key of ['@graph', 'mainEntity', 'mainEntityOfPage', 'itemListElement', 'item']) {
    if (key in data) {
      const found = findRecipeNode(data[key], depth + 1)
      if (found) return found
    }
  }
  return undefined
}

/** Liest alle JSON-LD-Blöcke aus einem HTML-Dokument. */
export function extractJsonLd(html: string): Json[] {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const out: Json[] = []
  doc.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
    const text = (el.textContent ?? '').trim().replace(/^<!\[CDATA\[|\]\]>$/g, '')
    try {
      out.push(JSON.parse(text))
    } catch {
      // Manche Seiten liefern fehlerhaftes JSON – überspringen.
    }
  })
  return out
}

export function decodeEntities(s: string): string {
  if (!s.includes('&')) return s
  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(`<!doctype html><body>${s}`, 'text/html')
    return doc.body.textContent ?? s
  }
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
}

function clean(s: unknown): string {
  if (typeof s !== 'string') return ''
  return decodeEntities(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t\u00a0]+/g, ' ')
    .trim()
}

function asList(v: Json): Json[] {
  if (v == null) return []
  return Array.isArray(v) ? v : [v]
}

function parseYield(v: Json): { servings?: number; servingsUnit?: string } {
  let fallback: { servings?: number; servingsUnit?: string } = {}
  // Bevorzugt einen Eintrag mit Einheit („12 Stück“) vor einer nackten Zahl („12“).
  for (const item of asList(v)) {
    if (typeof item === 'number') {
      fallback.servings ??= item
      continue
    }
    if (typeof item !== 'string') continue
    const m = clean(item).match(/(\d+(?:[.,]\d+)?)\s*(.*)$/)
    if (!m) continue
    const servings = Number(m[1].replace(',', '.'))
    const unit = m[2].trim()
    if (unit && !/^(servings?|portion\(en\)|portionen?)$/i.test(unit)) return { servings, servingsUnit: unit }
    if (fallback.servings === undefined) fallback = { servings }
  }
  return fallback.servings === undefined ? {} : { servings: fallback.servings, servingsUnit: 'Portionen' }
}

function parseInstructions(v: Json, group?: string): Step[] {
  const steps: Step[] = []
  for (const item of asList(v)) {
    if (typeof item === 'string') {
      for (const line of clean(item.replace(/<br\s*\/?>|<\/p>|<\/li>/gi, '\n')).split(/\n+/)) {
        const text = line.trim()
        if (text) steps.push({ group, text })
      }
    } else if (isObject(item)) {
      if (hasType(item, 'HowToSection')) {
        const name = clean(item.name) || undefined
        steps.push(...parseInstructions(item.itemListElement, name))
      } else if (hasType(item, 'ItemList')) {
        steps.push(...parseInstructions(item.itemListElement, group))
      } else {
        const text = clean(item.text) || clean(item.name) || clean(item.description)
        if (text) steps.push({ group, text })
      }
    }
  }
  return steps
}

/** Liefert die erste Bild-URL aus `image` (String, Liste oder ImageObject). */
export function extractImageUrl(v: Json): string | undefined {
  for (const item of asList(v)) {
    if (typeof item === 'string' && item.trim()) return item.trim()
    if (isObject(item)) {
      const url = item.url ?? item.contentUrl
      if (typeof url === 'string' && url.trim()) return url.trim()
    }
  }
  return undefined
}

export interface WebRecipeDraft {
  fields: RecipeFields
  imageUrl?: string
  /** Begriffe aus keywords/recipeCategory/recipeCuisine, zum Abgleich mit Kategorien */
  categoryHints: string[]
}

/** Wandelt einen schema.org/Recipe-Knoten in die Felder der App um. */
export function mapSchemaRecipe(node: JsonObject, sourceUrl?: string): WebRecipeDraft {
  const fields = emptyRecipeFields()
  fields.title = clean(node.name) || clean(node.headline)
  fields.description = clean(node.description)
  Object.assign(fields, parseYield(node.recipeYield ?? node.yield))
  fields.prepMinutes = parseDurationMinutes(node.prepTime)
  fields.cookMinutes = parseDurationMinutes(node.cookTime)
  fields.totalMinutes =
    parseDurationMinutes(node.totalTime) ??
    (fields.prepMinutes || fields.cookMinutes ? (fields.prepMinutes ?? 0) + (fields.cookMinutes ?? 0) : undefined)

  const ingredientLines = asList(node.recipeIngredient ?? node.ingredients)
    .map((x) => clean(x))
    .filter(Boolean)
  fields.ingredients = ingredientLines.length ? [{ items: ingredientLines.map(parseIngredientLine) }] : []
  fields.steps = parseInstructions(node.recipeInstructions)
  fields.sourceType = 'web'
  fields.sourceUrl = sourceUrl ?? (typeof node.url === 'string' ? node.url : undefined)
  fields.status = 'fertig'

  const hints = new Set<string>()
  for (const key of ['recipeCategory', 'recipeCuisine', 'keywords']) {
    for (const v of asList(node[key])) {
      if (typeof v !== 'string') continue
      for (const part of v.split(',')) {
        const t = clean(part)
        if (t) hints.add(t)
      }
    }
  }
  return { fields, imageUrl: extractImageUrl(node.image), categoryHints: [...hints] }
}

/** Komplett: HTML einer Rezeptseite → Rezept-Entwurf (oder `undefined`, wenn keine Rezeptdaten vorhanden). */
export function recipeFromHtml(html: string, sourceUrl?: string): WebRecipeDraft | undefined {
  const node = findRecipeNode(extractJsonLd(html))
  return node ? mapSchemaRecipe(node, sourceUrl) : undefined
}
