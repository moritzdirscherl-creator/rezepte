import { describe, expect, it } from 'vitest'
import type { Category, Recipe } from '../data/schema'
import { emptyRecipeFields } from '../data/schema'
import { parseIngredientsText } from './parse/ingredient'
import { filterRecipes, foldText, type RecipeFilter } from './search'

const cats: Category[] = [
  { id: 'suppe', name: 'Suppe', group: 'gang', sort: 1 },
  { id: 'salat', name: 'Salat', group: 'gang', sort: 2 },
  { id: 'veg', name: 'vegetarisch', group: 'ernaehrung', sort: 1 },
]

function recipe(id: string, title: string, extra: Partial<Recipe> = {}): Recipe {
  return { ...emptyRecipeFields(), id, title, createdAt: '2026-01-01', updatedAt: `2026-01-0${id}`, ...extra }
}

const recipes = [
  recipe('1', 'Käsespätzle', { ingredients: parseIngredientsText('500 g Spätzle\n200 g Bergkäse'), categoryIds: ['veg'], totalMinutes: 40 }),
  recipe('2', 'Linsensuppe', { categoryIds: ['suppe', 'veg'], totalMinutes: 70 }),
  recipe('3', 'Gurkensalat', { categoryIds: ['salat', 'veg'], prepMinutes: 10, status: 'entwurf' }),
  recipe('4', 'Gulaschsuppe', { categoryIds: ['suppe'], tags: ['Papa'] }),
]

const base: RecipeFilter = { query: '', categoryIds: [], status: 'alle', sort: 'neu' }
const ids = (list: Recipe[]) => list.map((r) => r.id)

describe('foldText', () => {
  it('vereinheitlicht Umlaute', () => {
    expect(foldText('Käse')).toBe(foldText('Kaese'))
    expect(foldText('Käse')).toBe('kase')
    expect(foldText('Grüße')).toBe('grusse')
  })
})

describe('filterRecipes', () => {
  it('sucht mit Umlaut-Varianten, Präfix und Zutaten', () => {
    expect(ids(filterRecipes(recipes, cats, { ...base, query: 'kase' }))).toEqual(['1'])
    expect(ids(filterRecipes(recipes, cats, { ...base, query: 'bergkaese' }))).toEqual(['1'])
    expect(ids(filterRecipes(recipes, cats, { ...base, query: 'suppe' })).sort()).toEqual(['2', '4'])
    expect(ids(filterRecipes(recipes, cats, { ...base, query: 'papa' }))).toEqual(['4'])
  })

  it('ODER innerhalb einer Gruppe, UND zwischen Gruppen', () => {
    expect(ids(filterRecipes(recipes, cats, { ...base, categoryIds: ['suppe', 'salat'] }))).toEqual(['4', '3', '2'])
    expect(ids(filterRecipes(recipes, cats, { ...base, categoryIds: ['suppe', 'veg'] }))).toEqual(['2'])
  })

  it('filtert nach Zeit und Status und sortiert', () => {
    expect(ids(filterRecipes(recipes, cats, { ...base, maxMinutes: 60 }))).toEqual(['3', '1'])
    expect(ids(filterRecipes(recipes, cats, { ...base, status: 'entwurf' }))).toEqual(['3'])
    expect(ids(filterRecipes(recipes, cats, { ...base, sort: 'az' }))).toEqual(['4', '3', '1', '2'])
  })
})
