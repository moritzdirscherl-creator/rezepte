import MiniSearch from 'minisearch'
import type { Category, Recipe } from '../data/schema'

/** Vereinheitlicht Umlaute und Akzente: „Käse“, „Kaese“ und „kase“ finden sich gegenseitig. */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ae/g, 'a')
    .replace(/oe/g, 'o')
    .replace(/ue/g, 'u')
}

interface SearchDoc {
  id: string
  title: string
  ingredients: string
  categories: string
  tags: string
  text: string
}

export function buildSearchIndex(recipes: Recipe[], categories: Category[]): MiniSearch<SearchDoc> {
  const catNames = new Map(categories.map((c) => [c.id, c.name]))
  const index = new MiniSearch<SearchDoc>({
    fields: ['title', 'ingredients', 'categories', 'tags', 'text'],
    storeFields: [],
    processTerm: (term) => {
      const folded = foldText(term)
      return folded.length > 1 ? folded : null
    },
    searchOptions: {
      boost: { title: 4, ingredients: 2, categories: 2, tags: 2 },
      prefix: true,
      fuzzy: (term) => (term.length > 4 ? 0.2 : false),
      combineWith: 'AND',
    },
  })
  index.addAll(
    recipes.map((r) => ({
      id: r.id,
      title: r.title,
      ingredients: r.ingredients.flatMap((g) => g.items.map((i) => i.name)).join(' '),
      categories: r.categoryIds.map((id) => catNames.get(id) ?? '').join(' '),
      tags: r.tags.join(' '),
      text: [r.description, r.notes, ...r.steps.map((s) => s.text)].join(' '),
    })),
  )
  return index
}

export interface RecipeFilter {
  query: string
  categoryIds: string[]
  maxMinutes?: number
  status: 'alle' | 'entwurf' | 'fertig'
  sort: 'neu' | 'az' | 'alt'
}

export function recipeMinutes(r: Recipe): number | undefined {
  if (r.totalMinutes) return r.totalMinutes
  if (r.prepMinutes || r.cookMinutes) return (r.prepMinutes ?? 0) + (r.cookMinutes ?? 0)
  return undefined
}

/**
 * Filtert und sortiert. Kategorien derselben Gruppe sind ODER-verknüpft
 * (Suppe oder Salat), verschiedene Gruppen UND-verknüpft (vegetarisch und Sommer).
 */
export function filterRecipes(
  recipes: Recipe[],
  categories: Category[],
  filter: RecipeFilter,
  index?: MiniSearch<SearchDoc>,
): Recipe[] {
  let result = recipes
  let scores: Map<string, number> | undefined
  const query = filter.query.trim()
  if (query) {
    const idx = index ?? buildSearchIndex(recipes, categories)
    const hits = idx.search(query)
    scores = new Map(hits.map((h) => [String(h.id), h.score]))
    result = result.filter((r) => scores!.has(r.id))
  }

  if (filter.categoryIds.length) {
    const groupOf = new Map(categories.map((c) => [c.id, c.group]))
    const byGroup = new Map<string, Set<string>>()
    for (const id of filter.categoryIds) {
      const group = groupOf.get(id)
      if (!group) continue
      if (!byGroup.has(group)) byGroup.set(group, new Set())
      byGroup.get(group)!.add(id)
    }
    result = result.filter((r) => [...byGroup.values()].every((ids) => r.categoryIds.some((c) => ids.has(c))))
  }

  if (filter.maxMinutes) {
    result = result.filter((r) => {
      const m = recipeMinutes(r)
      return m !== undefined && m <= filter.maxMinutes!
    })
  }

  if (filter.status !== 'alle') result = result.filter((r) => r.status === filter.status)

  const sorted = [...result]
  if (scores && filter.sort === 'neu') sorted.sort((a, b) => scores!.get(b.id)! - scores!.get(a.id)!)
  else if (filter.sort === 'az') sorted.sort((a, b) => a.title.localeCompare(b.title, 'de'))
  else if (filter.sort === 'alt') sorted.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))
  else sorted.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  return sorted
}
