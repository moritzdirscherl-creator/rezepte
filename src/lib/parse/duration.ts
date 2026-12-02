/**
 * Wandelt eine Zeitangabe in Minuten um.
 * Unterstützt ISO 8601 (`PT1H30M`, `P0DT0H20M`, `PT90M`) und deutsche Freitexte
 * („1 Std. 30 Min.“, „45 Minuten“, „1,5 Stunden“).
 */
export function parseDurationMinutes(input: unknown): number | undefined {
  if (typeof input === 'number' && Number.isFinite(input)) return Math.round(input)
  if (typeof input !== 'string') return undefined
  const s = input.trim()
  if (!s) return undefined

  const iso = s.match(/^P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i)
  if (iso && /\d/.test(s)) {
    const [, d, h, m, sec] = iso
    const total = Number(d ?? 0) * 1440 + Number(h ?? 0) * 60 + Number(m ?? 0) + Number(sec ?? 0) / 60
    return total > 0 ? Math.round(total) : undefined
  }

  let total = 0
  let found = false
  const hours = s.match(/(\d+(?:[.,]\d+)?)\s*(?:std\.?|stunden?|h)\b/i)
  if (hours) {
    total += Number(hours[1].replace(',', '.')) * 60
    found = true
  }
  const minutes = s.match(/(\d+)\s*(?:min\.?|minuten|minute)\b/i)
  if (minutes) {
    total += Number(minutes[1])
    found = true
  }
  if (!found && /^\d+$/.test(s)) return Number(s)
  return found && total > 0 ? Math.round(total) : undefined
}

/** „90“ → „1 Std. 30 Min.“ */
export function formatMinutes(min: number | undefined): string {
  if (!min) return ''
  const h = Math.floor(min / 60)
  const m = min % 60
  if (!h) return `${m} Min.`
  if (!m) return `${h} Std.`
  return `${h} Std. ${m} Min.`
}
