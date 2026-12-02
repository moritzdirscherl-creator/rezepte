import type { RecipeFields } from '../../data/schema'
import { emptyRecipeFields } from '../../data/schema'
import { parseDurationMinutes } from './duration'
import { normalizeFractions, parseIngredientsText, parseNumber } from './ingredient'
import { parseStepsText } from './steps'
import { NUMBER_WORDS, normalizeUnit } from './units'

/** Rolle einer Zeile in der Zeilen-Zuordnung. */
export type LineRole = 'titel' | 'zutat' | 'schritt' | 'notiz' | 'weg'

export const LINE_ROLES: { role: LineRole; label: string }[] = [
  { role: 'titel', label: 'Titel' },
  { role: 'zutat', label: 'Zutat' },
  { role: 'schritt', label: 'Schritt' },
  { role: 'notiz', label: 'Notiz' },
  { role: 'weg', label: 'Weg' },
]

export interface AnalyzedLine {
  text: string
  role: LineRole
}

export interface RecipeMeta {
  servings?: number
  servingsUnit?: string
  prepMinutes?: number
  cookMinutes?: number
  totalMinutes?: number
}

export interface TextAnalysis {
  lines: AnalyzedLine[]
  meta: RecipeMeta
}

type Context = 'start' | 'zutaten' | 'schritte' | 'notiz'

const BULLET_RE = /^[\s\-–•*·▪◦○□☐>]+/
const INGREDIENTS_HEADER = /^(zutaten|zutat|man\s+braucht|man\s+nehme|wir\s+brauchen|einkaufsliste|einkauf)\b/i
const STEPS_HEADER =
  /^(zubereitung|anleitung|so\s+geht'?s|und\s+so\s+geht'?s|zubereiten|arbeitsschritte|herstellung|vorgehen|vorgehensweise|methode)\b/i
const NOTES_HEADER =
  /^(tipps?|hinweise?|anmerkungen?|notiz(?:en)?|varianten?|info|dazu\s+passt|ps\b|p\.\s?s\.|schmeckt|hält\s+sich|aufbewahrung)/i
const SUBGROUP_START = /^(für\s+(den|die|das)\s+\S+|teig|füllung|belag|guss|glasur|soße|sauce|creme|streusel|boden|dressing|marinade|deko|topping)\b/i

const COOKING_VERBS =
  /\b(ver)?(rühr|misch|meng|back|koch|brat|dünst|schmor|gib|geb|füg|schneid|hack|würfel|schäl|reib|streu|verteil|heiz|lass|ruh|kühl|stell|leg|form|roll|knet|schlag|heb|würz|schmeck|servier|gieß|giess|erhitz|dämpf|püri|zerlass|schmelz|füll|bestreich|garnier|tropf|köchel|wend|dazu|einrühr|mariniere|abkühl|abdeck|zieh|nehm|wasch|putz|weich|quell|aufgeh|anbrat|anschwitz|ablösch|bind|dick|sieb|teil|wickel)\w*/i
const TIME_OR_TEMP =
  /\d+\s*(°|grad\b|min\b|min\.|minuten|std\b|std\.|stunden)|ober-?\s*\/?\s*unterhitze|umluft|backofen|\bofen\b|\bherd\b|pfanne|\btopf\b|schüssel|blech\b/i
const STARTS_WITH_QTY = /^(ca\.?\s*)?(\d|[½⅓⅔¼¾⅛])/
const STEP_NUMBERING = /^(\d+\s*[.)]|schritt\s*\d+)\s*[A-Za-zÄÖÜäöü]/i

const SERVINGS_RE =
  /(?:für|ergibt|reicht\s+für|zutaten\s+für|menge\s+für)\s+(?:ca\.\s*)?(\d+(?:[.,]\d+)?|[a-zäöüß]+)\s*(personen|pers\.?|portionen|stück|stk\.?|leute|blech|bleche|springform|kuchen|gläser|glas|kugeln)\b/i
const SERVINGS_ONLY_RE = /^(\d+)\s*(personen|pers\.?|portionen)$/i
const SERVINGS_LABEL_RE = /^(portionen|personen|menge|anzahl)\s*:?\s*(\d+)\s*$/i
const TIME_LINE_RE =
  /^(back|koch|gar|brat|ruhe|geh|kühl)?\s*(zeit|backzeit|kochzeit|garzeit|vorbereitung|vorbereitungszeit|zubereitungszeit|arbeitszeit|gesamtzeit|dauer)\s*[:-]?\s*(.+)$/i

function clean(line: string): string {
  return line.replace(BULLET_RE, '').replace(/\s+/g, ' ').trim()
}

function words(line: string): number {
  return line.split(/\s+/).filter(Boolean).length
}

function startsWithUnitOrNumberWord(line: string): boolean {
  const first = line.split(/\s+/)[0] ?? ''
  return !!normalizeUnit(first) || NUMBER_WORDS[first.toLowerCase()] !== undefined
}

/** Wörter, mit denen kein Satz endet – die Zeile geht also in der nächsten weiter. */
const DANGLING_WORDS = new Set(
  'und oder mit in im ins am an auf aus bei bis zu zum zur von vom für über unter um nach vor den die das der dem des ein eine einen einem einer etwas ca. etwa sowie dann noch gut sehr'.split(
    ' ',
  ),
)
/** Abkürzungen, deren Punkt kein Satzende ist. */
const ABBREVIATIONS = new Set(
  'std min ca evtl bzw zb z.b pck gr el tl msp stk max mind geh gestr usw etc bzw. ggf'.split(' '),
)

function endsSentence(line: string): boolean {
  if (/[!?:]$/.test(line)) return true
  if (!line.endsWith('.')) return false
  const lastWord = line.split(/\s+/).pop()!.toLowerCase().replace(/\.$/, '')
  return !ABBREVIATIONS.has(lastWord)
}

/** OCR (Lens, Live Text) bricht lange Sätze in mehrere Zeilen um – hier wieder zusammenfügen. */
function mergeContinuations(rawLines: string[]): string[] {
  const out: string[] = []
  let prevBlank = true
  for (const raw of rawLines) {
    const line = clean(raw)
    if (!line) {
      prevBlank = true
      continue
    }
    const prev = out[out.length - 1]
    let isContinuation = false
    if (!prevBlank && prev !== undefined && !endsSentence(prev) && !STARTS_WITH_QTY.test(prev)) {
      const lastWord = prev.split(/\s+/).pop()!.toLowerCase()
      const longPrev = prev.length >= 28 || words(prev) >= 5
      if (DANGLING_WORDS.has(lastWord) && words(prev) >= 3) isContinuation = true
      else if (longPrev && /^[a-zäöüß]/.test(line)) isContinuation = true
    }
    if (isContinuation) out[out.length - 1] = `${prev} ${line}`
    else out.push(line)
    prevBlank = false
  }
  return out
}

function parseServings(text: string): Pick<RecipeMeta, 'servings' | 'servingsUnit'> | undefined {
  const label = text.match(SERVINGS_LABEL_RE)
  if (label) return { servings: Number(label[2]), servingsUnit: /personen/i.test(label[1]) ? 'Personen' : 'Portionen' }
  const m = text.match(SERVINGS_RE) ?? text.match(SERVINGS_ONLY_RE)
  if (!m) return undefined
  const n = parseNumber(m[1]) ?? NUMBER_WORDS[m[1].toLowerCase()]
  if (n === undefined) return undefined
  let unit = m[2].toLowerCase().replace(/\.$/, '')
  unit =
    { pers: 'Personen', personen: 'Personen', leute: 'Personen', portionen: 'Portionen', stk: 'Stück', stück: 'Stück', bleche: 'Blech' }[
      unit
    ] ?? unit.charAt(0).toUpperCase() + unit.slice(1)
  return { servings: n, servingsUnit: unit }
}

function scoreLine(line: string, context: Context): { ing: number; step: number } {
  let ing = 0
  let step = 0
  const w = words(line)
  const normalized = normalizeFractions(line)
  if (STARTS_WITH_QTY.test(normalized) && !STEP_NUMBERING.test(line)) ing += 3
  if (startsWithUnitOrNumberWord(normalized.replace(/^[\d\s/.,-]+/, ''))) ing += 2
  if (w <= 5) ing += 1
  if (!/[.!?]$/.test(line)) ing += 1
  if (context === 'zutaten') ing += 2
  if (line.length > 60) ing -= 3

  if (w >= 8) step += 3
  else if (w >= 6) step += 1
  if (COOKING_VERBS.test(line) && w >= 3) step += 2
  if (TIME_OR_TEMP.test(line)) step += 2
  if (/[.!]$/.test(line)) step += 1
  if (context === 'schritte') step += 2
  if (STEP_NUMBERING.test(line)) step += 3
  return { ing, step }
}

/**
 * Teilt Freitext (z. B. aus Google Lens) in Zeilen und schlägt für jede Zeile eine Rolle vor.
 * Die Vorschläge sind Heuristiken – der Mensch bestätigt sie in der Zeilen-Zuordnung.
 */
export function analyzeRecipeText(text: string): TextAnalysis {
  const lines = mergeContinuations(text.split(/\r?\n/))
  const meta: RecipeMeta = {}
  const result: AnalyzedLine[] = []
  let context: Context = 'start'
  let titleFound = false

  for (const line of lines) {
    const servings = parseServings(line)
    if (servings && meta.servings === undefined) Object.assign(meta, servings)

    // Überschriften der Abschnitte
    if (line.length <= 50 && INGREDIENTS_HEADER.test(line)) {
      context = 'zutaten'
      result.push({ text: line, role: 'weg' })
      continue
    }
    if (line.length <= 40 && STEPS_HEADER.test(line)) {
      context = 'schritte'
      result.push({ text: line, role: 'weg' })
      continue
    }
    if (NOTES_HEADER.test(line)) {
      context = 'notiz'
      const headerOnly = line.replace(/[:\s]+$/, '').length <= 14 && words(line) <= 2
      result.push({ text: line, role: headerOnly ? 'weg' : 'notiz' })
      continue
    }

    // Zeit- und Portionsangaben als eigene Zeile → in die Metadaten
    const time = line.match(TIME_LINE_RE)
    if (time && words(line) <= 6) {
      const minutes = parseDurationMinutes(time[3])
      if (minutes !== undefined) {
        const label = `${time[1] ?? ''}${time[2]}`.toLowerCase()
        if (/back|koch|gar|brat/.test(label)) meta.cookMinutes ??= minutes
        else if (/gesamt|dauer/.test(label)) meta.totalMinutes ??= minutes
        else meta.prepMinutes ??= minutes
        result.push({ text: line, role: 'weg' })
        continue
      }
    }
    if (
      SERVINGS_ONLY_RE.test(line) ||
      SERVINGS_LABEL_RE.test(line) ||
      (servings && words(line) <= 4 && /^(für|ergibt|reicht)/i.test(line))
    ) {
      result.push({ text: line, role: 'weg' })
      continue
    }

    // Zwischenüberschriften wie „Für den Teig:“
    const isSubgroup =
      line.length <= 40 &&
      !/\d/.test(line) &&
      (/:$/.test(line) || (SUBGROUP_START.test(line) && words(line) <= 4 && !/[.!]$/.test(line)))
    if (isSubgroup && (titleFound || context !== 'start')) {
      const heading = line.endsWith(':') ? line : `${line}:`
      const role: LineRole = context === 'schritte' ? 'schritt' : context === 'notiz' ? 'notiz' : 'zutat'
      if (context === 'start') context = 'zutaten'
      result.push({ text: heading, role })
      continue
    }

    if (context === 'notiz') {
      result.push({ text: line, role: 'notiz' })
      continue
    }

    const { ing, step } = scoreLine(line, context)

    if (!titleFound && context === 'start' && line.length <= 60 && ing < 5 && step < 4) {
      titleFound = true
      result.push({ text: line, role: 'titel' })
      continue
    }

    const role: LineRole = ing > step || (ing === step && context !== 'schritte') ? 'zutat' : 'schritt'
    if (role === 'schritt' && step >= 4) context = 'schritte'
    else if (role === 'zutat' && context === 'start') context = 'zutaten'
    result.push({ text: line, role })
  }

  return { lines: result, meta }
}

const SERVINGS_SUFFIX_RE = /\s*[(,–-]?\s*(für|ergibt)\s+\S+\s+(personen|pers\.?|portionen|stück|leute|blech|springform)\)?\s*$/i

/** Baut aus den (vom Menschen bestätigten) Zeilen die Rezeptfelder. */
export function buildRecipeFromLines(lines: AnalyzedLine[], meta: RecipeMeta = {}): RecipeFields {
  const fields = emptyRecipeFields()
  const titles = lines.filter((l) => l.role === 'titel').map((l) => l.text)
  fields.title = (titles[0] ?? '').replace(SERVINGS_SUFFIX_RE, '').trim()
  fields.description = titles.slice(1).join(' ')
  fields.ingredients = parseIngredientsText(
    lines
      .filter((l) => l.role === 'zutat')
      .map((l) => l.text)
      .join('\n'),
  )
  fields.steps = parseStepsText(
    lines
      .filter((l) => l.role === 'schritt')
      .map((l) => l.text)
      .join('\n'),
  )
  fields.notes = lines
    .filter((l) => l.role === 'notiz')
    .map((l) => l.text)
    .join('\n')
  Object.assign(fields, meta)
  if (fields.totalMinutes === undefined && (fields.prepMinutes || fields.cookMinutes)) {
    fields.totalMinutes = (fields.prepMinutes ?? 0) + (fields.cookMinutes ?? 0)
  }
  return fields
}

/** Findet die erste URL in einem Text (für geteilte Inhalte). */
export function findUrl(text: string): string | undefined {
  return text.match(/https?:\/\/[^\s<>"']+/i)?.[0]?.replace(/[),.;!?]+$/, '')
}
