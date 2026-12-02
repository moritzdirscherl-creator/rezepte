import type { IngredientGroup, IngredientItem } from '../../data/schema'
import { FRACTION_FRIENDLY_UNITS, NUMBER_WORDS, normalizeUnit } from './units'

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅕': '1/5',
  '⅖': '2/5',
  '⅗': '3/5',
  '⅘': '4/5',
  '⅙': '1/6',
  '⅚': '5/6',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
}
const UNICODE_FRACTION_CHARS = Object.keys(UNICODE_FRACTIONS).join('')

/** Wandelt ½, 1½ und den Bruchstrich ⁄ in einfache Schreibweise (1/2, 1 1/2) um. */
export function normalizeFractions(s: string): string {
  return s
    .replace(/⁄/g, '/')
    .replace(new RegExp(`(\\d)([${UNICODE_FRACTION_CHARS}])`, 'g'), '$1 $2')
    .replace(new RegExp(`[${UNICODE_FRACTION_CHARS}]`, 'g'), (c) => UNICODE_FRACTIONS[c])
}

const NUM = String.raw`\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:[.,]\d+)?`
const APPROX = String.raw`ca\.?|circa|zirka|etwa|ungefähr|rund`
const QTY_RE = new RegExp(String.raw`^(?:(${APPROX})\s*)?(${NUM})(?:\s*(?:-|–|—|bis)\s*(${NUM}))?`, 'i')
const WORD_RE = /^([A-Za-zÄÖÜäöüß]+\.?)(?=$|[\s,;()])/
const TRAILING_QTY_RE = new RegExp(
  String.raw`^(.+?)\s+(${NUM})(?:\s*(?:-|–|bis)\s*(${NUM}))?\s*([A-Za-zÄÖÜäöüß]+\.?)?$`,
)

/** Ungefähre Mengenangaben am Zeilenanfang. Reihenfolge: längere Wendungen zuerst. */
const VAGUE_PREFIX_RE =
  /^(ein\s+wenig|ein\s+bisschen|ein\s+paar|ein\s+klein\s+wenig|etwas|wenig|einige|reichlich|viel|evtl\.?|eventuell|optional|nach\s+belieben|nach\s+gefühl|nach\s+geschmack|n\.\s?b\.)\s+/i

const TRAILING_NOTE_RE =
  /\s*[,;]?\s*(nach\s+(?:belieben|geschmack|gefühl|bedarf)|n\.\s?b\.|zum\s+[A-Za-zÄÖÜäöüß]+|für\s+(?:die\s+form|das\s+blech|die\s+deko(?:ration)?)|evtl\.?|optional|oder\s+mehr|je\s+nach\s+geschmack)\s*$/i

/** Adjektive zwischen Menge und Einheit („1 gestrichener TL“). */
const UNIT_ADJECTIVES = new Set([
  'gestrichen',
  'gestrichene',
  'gestrichener',
  'gestrichenen',
  'gestr.',
  'gehäuft',
  'gehäufte',
  'gehäufter',
  'gehäuften',
  'geh.',
  'knapp',
  'knappe',
  'knapper',
  'gut',
  'gute',
  'guter',
  'voll',
  'volle',
  'voller',
  'groß',
  'große',
  'großer',
  'großen',
  'klein',
  'kleine',
  'kleiner',
  'kleinen',
])

export function parseNumber(s: string): number | undefined {
  const t = s.trim().replace(',', '.')
  const mixed = t.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) return Number(mixed[3]) === 0 ? undefined : Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = t.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[2]) === 0 ? undefined : Number(frac[1]) / Number(frac[2])
  if (!/^\d+(?:\.\d+)?$/.test(t)) return undefined
  return Number(t)
}

function stripBullet(line: string): string {
  return line.replace(/^[\s\-–•*·▪◦○□☐>]+/, '').trim()
}

function joinNotes(...notes: (string | undefined)[]): string | undefined {
  const parts = notes.map((n) => n?.trim()).filter((n): n is string => !!n)
  return parts.length ? parts.join(', ') : undefined
}

/** Zerlegt eine Zutatenzeile wie „1 1/2 EL Zucker (gehäuft)“ in Menge, Einheit, Name und Notiz. */
export function parseIngredientLine(raw: string): IngredientItem {
  let rest = normalizeFractions(stripBullet(raw)).replace(/\s+/g, ' ')
  let qty: number | undefined
  let qtyMax: number | undefined
  let unit: string | undefined
  const notes: (string | undefined)[] = []

  // Klammern sind fast immer Anmerkungen: „1 Dose Tomaten (400 g)“
  rest = rest
    .replace(/\(([^)]*)\)/g, (_, inner: string) => {
      notes.push(inner)
      return ' '
    })
    .replace(/\s+/g, ' ')
    .trim()

  const vague = rest.match(VAGUE_PREFIX_RE)
  if (vague) {
    notes.unshift(vague[1])
    rest = rest.slice(vague[0].length)
  }

  const qtyMatch = rest.match(QTY_RE)
  if (qtyMatch) {
    qty = parseNumber(qtyMatch[2])
    qtyMax = qtyMatch[3] ? parseNumber(qtyMatch[3]) : undefined
    if (qtyMatch[1]) notes.unshift('ca.')
    rest = rest.slice(qtyMatch[0].length).trim()
  } else if (!vague) {
    const word = rest.match(/^([A-Za-zÄÖÜäöüß]+)\s+(?!und\b)/)
    const value = word ? NUMBER_WORDS[word[1].toLowerCase()] : undefined
    if (word && value !== undefined) {
      qty = value
      rest = rest.slice(word[0].length).trim()
    } else {
      // Menge hinten, wie oft auf Zetteln: „Mehl 500 g“, „Eier 3“
      const trailingQty = rest.match(TRAILING_QTY_RE)
      const trailingUnit = trailingQty?.[4] ? normalizeUnit(trailingQty[4]) : undefined
      if (trailingQty && !/\btyp$/i.test(trailingQty[1]) && (!trailingQty[4] || trailingUnit)) {
        qty = parseNumber(trailingQty[2])
        qtyMax = trailingQty[3] ? parseNumber(trailingQty[3]) : undefined
        unit = trailingUnit
        rest = trailingQty[1]
      }
    }
  }

  // Einheit, evtl. mit Adjektiv davor
  let unitWord = rest.match(WORD_RE)
  let adjective: string | undefined
  if (unitWord && UNIT_ADJECTIVES.has(unitWord[1].toLowerCase())) {
    const afterAdj = rest.slice(unitWord[0].length).trim()
    const next = afterAdj.match(WORD_RE)
    if (next && normalizeUnit(next[1])) {
      adjective = unitWord[1]
      rest = afterAdj
      unitWord = next
    }
  }
  if (unitWord && !unit) {
    const normalized = normalizeUnit(unitWord[1])
    // Einzelbuchstaben wie „l“ nur direkt nach einer Zahl als Einheit werten
    const allowed = normalized && (qty !== undefined || unitWord[1].replace('.', '').length > 1)
    if (allowed) {
      const afterUnit = rest.slice(unitWord[0].length).trim()
      if (afterUnit) {
        unit = normalized
        rest = afterUnit
        if (adjective) notes.unshift(adjective)
      } else if (adjective) {
        rest = `${adjective} ${rest}`
      }
    } else if (adjective) {
      rest = `${adjective} ${rest}`
    }
  }

  const trailing = rest.match(TRAILING_NOTE_RE)
  if (trailing && trailing.index && trailing.index > 0) {
    notes.push(trailing[1])
    rest = rest.slice(0, trailing.index).trim()
  }

  // „200 g Butter, weich“ → Notiz „weich“ (nur wenn Menge/Einheit erkannt, sonst „Salz, Pfeffer“ zerreißen)
  if ((qty !== undefined || unit) && rest.includes(',')) {
    const idx = rest.indexOf(',')
    notes.push(rest.slice(idx + 1))
    rest = rest.slice(0, idx).trim()
  }

  const name = rest.replace(/^[,;:\s]+|[,;:\s]+$/g, '')
  return {
    qty,
    qtyMax,
    unit,
    name: name || raw.trim(),
    note: joinNotes(...notes),
    raw: raw.trim(),
  }
}

/** Eine kurze Zeile mit Doppelpunkt am Ende ist eine Gruppen-Überschrift („Für den Teig:“). */
export function asHeading(line: string): string | undefined {
  const m = line.trim().match(/^(.{1,45}):$/)
  if (!m) return undefined
  const text = stripBullet(m[1]).trim()
  if (!text || QTY_RE.test(text)) return undefined
  return text
}

/** Textfeld (eine Zutat pro Zeile, Überschriften mit „:“) → Zutatengruppen. */
export function parseIngredientsText(text: string): IngredientGroup[] {
  const groups: IngredientGroup[] = []
  let current: IngredientGroup | undefined
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const heading = asHeading(line)
    if (heading !== undefined) {
      current = { group: heading, items: [] }
      groups.push(current)
      continue
    }
    if (!current) {
      current = { items: [] }
      groups.push(current)
    }
    current.items.push(parseIngredientLine(line))
  }
  return groups.filter((g) => g.items.length > 0)
}

/** Zutatengruppen → Text für das Textfeld im Editor. */
export function ingredientsToText(groups: IngredientGroup[]): string {
  const blocks = groups.map((g) => {
    const lines = g.items.map((i) => i.raw)
    return g.group ? [`${g.group}:`, ...lines].join('\n') : lines.join('\n')
  })
  return blocks.join('\n\n')
}

const FRACTION_GLYPHS: [number, string][] = [
  [0.125, '⅛'],
  [0.25, '¼'],
  [1 / 3, '⅓'],
  [0.5, '½'],
  [2 / 3, '⅔'],
  [0.75, '¾'],
]

/** Formatiert eine Menge. Bei umgerechneten Mengen wird sinnvoll gerundet. */
export function formatQty(n: number, unit?: string, scaled = false): string {
  const fractionFriendly = unit === undefined || FRACTION_FRIENDLY_UNITS.has(unit)
  if (fractionFriendly) {
    const whole = Math.floor(n + 1e-9)
    const frac = n - whole
    if (frac < 0.03 && whole > 0) return String(whole)
    if (frac > 0.97) return String(whole + 1)
    const tolerance = scaled ? 0.06 : 0.02
    for (const [value, glyph] of FRACTION_GLYPHS) {
      if (Math.abs(frac - value) < tolerance) return whole ? `${whole}${glyph}` : glyph
    }
  }
  let rounded: number
  if (!scaled) rounded = Math.round(n * 100) / 100
  else if (n >= 100) rounded = Math.round(n / 5) * 5
  else if (n >= 10) rounded = Math.round(n)
  else rounded = Math.round(n * 10) / 10
  return String(rounded).replace('.', ',')
}

/** Mengenangabe einer Zutat für die Anzeige, z. B. „1–2 EL“ (mit Umrechnungsfaktor). */
export function formatAmount(item: IngredientItem, factor = 1): string {
  if (item.qty === undefined) return item.unit ?? ''
  const scaled = factor !== 1
  let amount = formatQty(item.qty * factor, item.unit, scaled)
  if (item.qtyMax !== undefined) amount += `–${formatQty(item.qtyMax * factor, item.unit, scaled)}`
  return item.unit ? `${amount} ${item.unit}` : amount
}
