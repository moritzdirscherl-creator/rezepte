import type { Category, CategoryGroup } from './schema'

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/&/g, 'und')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const SEED: Record<CategoryGroup, string[]> = {
  gang: [
    'Vorspeise',
    'Suppe',
    'Salat',
    'Hauptgericht',
    'Beilage',
    'Soße & Dip',
    'Dessert',
    'Kuchen & Torten',
    'Plätzchen & Gebäck',
    'Brot & Brötchen',
    'Frühstück',
    'Getränk',
    'Eingemachtes',
  ],
  ernaehrung: ['vegetarisch', 'vegan', 'mit Fleisch', 'mit Fisch'],
  anlass: ['Alltag', 'Gäste', 'Geburtstag', 'Grillen', 'Ostern', 'Weihnachten'],
  saison: ['Frühling', 'Sommer', 'Herbst', 'Winter'],
  kueche: ['Hausmannskost', 'Italienisch', 'Asiatisch', 'Mediterran', 'Orientalisch'],
  von: ['Papa', 'Mama', 'Oma', 'Opa', 'aus dem Internet'],
}

/** Feste IDs, damit Sicherungen verschiedener Geräte dieselben Standard-Kategorien teilen. */
export const SEED_CATEGORIES: Category[] = Object.entries(SEED).flatMap(([group, names]) =>
  names.map((name, i) => ({
    id: `${group}-${slugify(name)}`,
    name,
    group: group as CategoryGroup,
    sort: (i + 1) * 10,
  })),
)
