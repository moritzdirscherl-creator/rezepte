import type { Step } from '../../data/schema'
import { asHeading } from './ingredient'

const NUMBERING_RE = /^(?:schritt\s*\d+\s*[:.)-]?|\d+\s*[.)]|[a-z]\))\s*/i
const BULLET_RE = /^[\s\-–•*·▪◦○□☐>]+/

/** Textfeld (ein Schritt pro Zeile, Abschnitte mit „:“) → Schritte. */
export function parseStepsText(text: string): Step[] {
  const steps: Step[] = []
  let group: string | undefined
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const heading = asHeading(line)
    if (heading !== undefined) {
      group = heading
      continue
    }
    const textOnly = line.replace(BULLET_RE, '').replace(NUMBERING_RE, '').trim()
    if (textOnly) steps.push({ group, text: textOnly })
  }
  return steps
}

/** Schritte → Text für das Textfeld im Editor. */
export function stepsToText(steps: Step[]): string {
  const out: string[] = []
  let group: string | undefined
  for (const step of steps) {
    if (step.group !== group) {
      if (out.length) out.push('')
      if (step.group) out.push(`${step.group}:`)
      group = step.group
    }
    out.push(step.text)
  }
  return out.join('\n')
}
