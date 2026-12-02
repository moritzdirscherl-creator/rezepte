import { z } from 'zod'

/** Eine Zutat. `raw` ist die Originalzeile und erlaubt eine verlustfreie Bearbeitung. */
export const IngredientItemSchema = z.object({
  qty: z.number().optional(),
  qtyMax: z.number().optional(),
  unit: z.string().optional(),
  name: z.string(),
  note: z.string().optional(),
  raw: z.string(),
})
export type IngredientItem = z.infer<typeof IngredientItemSchema>

export const IngredientGroupSchema = z.object({
  group: z.string().optional(),
  items: z.array(IngredientItemSchema),
})
export type IngredientGroup = z.infer<typeof IngredientGroupSchema>

export const StepSchema = z.object({
  group: z.string().optional(),
  text: z.string(),
})
export type Step = z.infer<typeof StepSchema>

export const DIFFICULTIES = ['einfach', 'mittel', 'aufwendig'] as const
export const STATUSES = ['entwurf', 'fertig'] as const
export const SOURCE_TYPES = ['zettel', 'web', 'text', 'manuell'] as const

export const RecipeSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().default(''),
  servings: z.number().optional(),
  servingsUnit: z.string().optional(),
  prepMinutes: z.number().optional(),
  cookMinutes: z.number().optional(),
  totalMinutes: z.number().optional(),
  difficulty: z.enum(DIFFICULTIES).optional(),
  ingredients: z.array(IngredientGroupSchema).default([]),
  steps: z.array(StepSchema).default([]),
  notes: z.string().default(''),
  tags: z.array(z.string()).default([]),
  categoryIds: z.array(z.string()).default([]),
  status: z.enum(STATUSES).default('fertig'),
  sourceType: z.enum(SOURCE_TYPES).default('manuell'),
  sourceUrl: z.string().optional(),
  coverImageId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})
export type Recipe = z.infer<typeof RecipeSchema>

/** Alles am Rezept, was man bearbeiten kann (ohne Verwaltungsfelder). */
export type RecipeFields = Omit<Recipe, 'id' | 'createdAt' | 'updatedAt' | 'coverImageId'>

export const IMAGE_KINDS = ['original', 'foto'] as const
export type ImageKind = (typeof IMAGE_KINDS)[number]

export interface RecipeImage {
  id: string
  recipeId: string
  /** `original` = abfotografierter Zettel, `foto` = Bild vom fertigen Gericht */
  kind: ImageKind
  blob: Blob
  thumb: Blob
  width: number
  height: number
  position: number
}

export const CATEGORY_GROUPS = ['gang', 'ernaehrung', 'anlass', 'saison', 'kueche', 'von'] as const
export type CategoryGroup = (typeof CATEGORY_GROUPS)[number]

export const CATEGORY_GROUP_LABELS: Record<CategoryGroup, string> = {
  gang: 'Gang',
  ernaehrung: 'Ernährung',
  anlass: 'Anlass',
  saison: 'Saison',
  kueche: 'Küche',
  von: 'Von wem',
}

export const CategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  group: z.enum(CATEGORY_GROUPS),
  sort: z.number(),
})
export type Category = z.infer<typeof CategorySchema>

/** Format der Sicherungsdatei (rezepte.json im ZIP). */
export const ExportImageSchema = z.object({
  id: z.string(),
  recipeId: z.string(),
  kind: z.enum(IMAGE_KINDS),
  width: z.number(),
  height: z.number(),
  position: z.number(),
  file: z.string(),
  thumbFile: z.string(),
})
export type ExportImage = z.infer<typeof ExportImageSchema>

export const EXPORT_FORMAT = 'familien-rezepte'
export const EXPORT_VERSION = 1

export const ExportSchema = z.object({
  format: z.literal(EXPORT_FORMAT),
  version: z.number(),
  exportedAt: z.string(),
  recipes: z.array(RecipeSchema),
  categories: z.array(CategorySchema),
  images: z.array(ExportImageSchema),
})
export type ExportData = z.infer<typeof ExportSchema>

export function newId(): string {
  return crypto.randomUUID()
}

export function emptyRecipeFields(): RecipeFields {
  return {
    title: '',
    description: '',
    ingredients: [],
    steps: [],
    notes: '',
    tags: [],
    categoryIds: [],
    status: 'fertig',
    sourceType: 'manuell',
  }
}
