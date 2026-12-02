import { describe, expect, it } from 'vitest'
import { formatMinutes, parseDurationMinutes } from './duration'

describe('parseDurationMinutes', () => {
  it.each([
    ['PT1H30M', 90],
    ['PT90M', 90],
    ['PT1H', 60],
    ['P0DT0H20M', 20],
    ['PT45M30S', 46],
    ['P1D', 1440],
    ['45 Minuten', 45],
    ['45 Min.', 45],
    ['1 Std. 30 Min.', 90],
    ['1,5 Stunden', 90],
    ['2 h', 120],
    ['30', 30],
  ])('%s → %i', (input, expected) => {
    expect(parseDurationMinutes(input)).toBe(expected)
  })

  it('gibt undefined für Unsinn', () => {
    expect(parseDurationMinutes('PT')).toBeUndefined()
    expect(parseDurationMinutes('')).toBeUndefined()
    expect(parseDurationMinutes('lange')).toBeUndefined()
    expect(parseDurationMinutes(null)).toBeUndefined()
    expect(parseDurationMinutes('PT0M')).toBeUndefined()
  })
})

describe('formatMinutes', () => {
  it('formatiert', () => {
    expect(formatMinutes(45)).toBe('45 Min.')
    expect(formatMinutes(60)).toBe('1 Std.')
    expect(formatMinutes(95)).toBe('1 Std. 35 Min.')
    expect(formatMinutes(undefined)).toBe('')
  })
})
