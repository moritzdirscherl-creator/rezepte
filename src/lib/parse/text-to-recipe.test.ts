import { describe, expect, it } from 'vitest'
import { analyzeRecipeText, buildRecipeFromLines, findUrl } from './text-to-recipe'

const roles = (text: string) => analyzeRecipeText(text).lines.map((l) => [l.role, l.text])

describe('analyzeRecipeText', () => {
  it('Papas Zettel ohne Überschriften (Lens-Zeilenumbrüche)', () => {
    const text = `Gulasch (für 6 Personen)
1 kg Rindfleisch
500 g Zwiebeln
2 EL Paprika edelsüß
1 EL Tomatenmark
Salz, Pfeffer
Kümmel
Zwiebeln in Würfel schneiden und in
Schmalz goldbraun anbraten.
Fleisch dazugeben und kräftig
anbraten, mit Paprika bestäuben.
Mit Wasser ablöschen und 2 Std.
schmoren lassen.
Tipp: am nächsten Tag schmeckt es besser!`
    expect(roles(text)).toEqual([
      ['titel', 'Gulasch (für 6 Personen)'],
      ['zutat', '1 kg Rindfleisch'],
      ['zutat', '500 g Zwiebeln'],
      ['zutat', '2 EL Paprika edelsüß'],
      ['zutat', '1 EL Tomatenmark'],
      ['zutat', 'Salz, Pfeffer'],
      ['zutat', 'Kümmel'],
      ['schritt', 'Zwiebeln in Würfel schneiden und in Schmalz goldbraun anbraten.'],
      ['schritt', 'Fleisch dazugeben und kräftig anbraten, mit Paprika bestäuben.'],
      ['schritt', 'Mit Wasser ablöschen und 2 Std. schmoren lassen.'],
      ['notiz', 'Tipp: am nächsten Tag schmeckt es besser!'],
    ])
    const analysis = analyzeRecipeText(text)
    const recipe = buildRecipeFromLines(analysis.lines, analysis.meta)
    expect(recipe.title).toBe('Gulasch')
    expect(recipe.servings).toBe(6)
    expect(recipe.servingsUnit).toBe('Personen')
    expect(recipe.ingredients[0].items).toHaveLength(6)
    expect(recipe.steps).toHaveLength(3)
    expect(recipe.notes).toBe('Tipp: am nächsten Tag schmeckt es besser!')
  })

  it('Rezept mit Überschriften, Gruppen und Nummerierung', () => {
    const text = `Omas Käsekuchen

Zutaten für 1 Springform:
Für den Boden:
200 g Mehl
100 g Butter
1 Ei
Füllung
1 kg Quark
200 g Zucker
1 Pck. Vanillepuddingpulver
4 Eier

Zubereitung:
1. Boden kneten und in die Form drücken.
2. Füllung verrühren und auf den Boden geben.
3. Bei 175 Grad Umluft 60 Min. backen.

Backzeit: 60 Minuten`
    const analysis = analyzeRecipeText(text)
    expect(analysis.lines.map((l) => l.role)).toEqual([
      'titel',
      'weg',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'weg',
      'schritt',
      'schritt',
      'schritt',
      'weg',
    ])
    expect(analysis.meta).toMatchObject({ servings: 1, servingsUnit: 'Springform', cookMinutes: 60 })
    const recipe = buildRecipeFromLines(analysis.lines, analysis.meta)
    expect(recipe.title).toBe('Omas Käsekuchen')
    expect(recipe.ingredients.map((g) => g.group)).toEqual(['Für den Boden', 'Füllung'])
    expect(recipe.ingredients[1].items.map((i) => i.name)).toEqual(['Quark', 'Zucker', 'Vanillepuddingpulver', 'Eier'])
    expect(recipe.steps.map((s) => s.text)).toEqual([
      'Boden kneten und in die Form drücken.',
      'Füllung verrühren und auf den Boden geben.',
      'Bei 175 Grad Umluft 60 Min. backen.',
    ])
    expect(recipe.cookMinutes).toBe(60)
    expect(recipe.totalMinutes).toBe(60)
  })

  it('kopierter Text von einer Webseite', () => {
    const text = `Spaghetti Carbonara
Zubereitungszeit: 25 Min.
Portionen: 2
Zutaten
200 g Spaghetti
100 g Guanciale
2 Eigelb
50 g Pecorino
Pfeffer
Anleitung
Spaghetti in Salzwasser bissfest kochen.
Guanciale in Streifen schneiden und knusprig braten.
Eigelb mit Pecorino verrühren, alles vermengen.`
    const analysis = analyzeRecipeText(text)
    expect(roles(text).map(([r]) => r)).toEqual([
      'titel',
      'weg',
      'weg',
      'weg',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'zutat',
      'weg',
      'schritt',
      'schritt',
      'schritt',
    ])
    expect(analysis.meta).toMatchObject({ servings: 2, prepMinutes: 25 })
  })

  it('verschmilzt keine Zutatenzeilen', () => {
    const text = `Pfannkuchen
250 g Mehl
eine Prise Salz
3 Eier
etwas Butter`
    expect(analyzeRecipeText(text).lines).toHaveLength(5)
  })
})

describe('findUrl', () => {
  it('findet die URL im geteilten Text', () => {
    expect(findUrl('Schau mal: https://www.chefkoch.de/rezepte/123/Gulasch.html.')).toBe(
      'https://www.chefkoch.de/rezepte/123/Gulasch.html',
    )
    expect(findUrl('kein Link')).toBeUndefined()
  })
})
