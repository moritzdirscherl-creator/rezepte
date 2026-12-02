import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { extractImageUrl, findRecipeNode, recipeFromHtml } from './jsonld'

const fixture = (name: string) => readFileSync(join(__dirname, '__fixtures__', name), 'utf8')

describe('recipeFromHtml', () => {
  it('liest ein Rezept mit @graph, HowToSection und ISO-Zeiten', () => {
    const draft = recipeFromHtml(fixture('rezept-graph.html'), 'https://example.org/apfelkuchen')
    expect(draft).toBeDefined()
    const f = draft!.fields
    expect(f.title).toBe('Omas Apfelkuchen')
    expect(f.description).toBe('Saftiger Rührkuchen mit Äpfeln & Zimt')
    expect(f.servings).toBe(12)
    expect(f.servingsUnit).toBe('Stück')
    expect(f.prepMinutes).toBe(20)
    expect(f.cookMinutes).toBe(45)
    expect(f.totalMinutes).toBe(65)
    expect(f.sourceType).toBe('web')
    expect(f.sourceUrl).toBe('https://example.org/apfelkuchen')
    expect(f.ingredients[0].items.map((i) => [i.qty, i.unit, i.name])).toEqual([
      [250, 'g', 'Mehl'],
      [125, 'g', 'Zucker'],
      [3, undefined, 'Eier'],
      [1, 'Pck.', 'Backpulver'],
      [4, undefined, 'Äpfel'],
    ])
    expect(f.steps).toEqual([
      { group: 'Teig', text: 'Butter und Zucker schaumig rühren.' },
      { group: 'Teig', text: 'Eier einzeln unterrühren, Mehl & Backpulver unterheben.' },
      { group: 'Belag', text: 'Äpfel schälen, in Spalten schneiden und auf den Teig legen.' },
      { group: 'Belag', text: 'Bei 180 °C ca. 45 Minuten backen.' },
    ])
    expect(draft!.imageUrl).toBe('https://example.org/bilder/apfelkuchen.jpg')
    expect(draft!.categoryHints).toEqual(['Kuchen', 'Deutsch', 'Apfel', 'Herbst'])
  })

  it('liest ein einfaches Rezept mit Anleitung als Text', () => {
    const draft = recipeFromHtml(fixture('rezept-einfach.html'))
    expect(draft).toBeDefined()
    const f = draft!.fields
    expect(f.title).toBe('Kartoffelsuppe')
    expect(f.servings).toBe(4)
    expect(f.servingsUnit).toBe('Portionen')
    expect(f.steps.map((s) => s.text)).toEqual([
      'Kartoffeln schälen und würfeln.',
      'In Brühe 20 Minuten kochen.',
      'Pürieren und abschmecken.',
    ])
    expect(f.sourceUrl).toBe('https://example.com/suppe')
  })

  it('gibt undefined zurück, wenn keine Rezeptdaten vorhanden sind', () => {
    expect(recipeFromHtml('<html><body><h1>Blog</h1></body></html>')).toBeUndefined()
    expect(recipeFromHtml('<script type="application/ld+json">{kaputt</script>')).toBeUndefined()
  })
})

describe('findRecipeNode / extractImageUrl', () => {
  it('findet Rezepte in Listen und mit Typ-Array', () => {
    const node = findRecipeNode([{ '@type': 'WebPage' }, { '@type': ['Thing', 'Recipe'], name: 'X' }])
    expect(node?.name).toBe('X')
  })
  it('liest Bilder aus ImageObject und Listen', () => {
    expect(extractImageUrl({ '@type': 'ImageObject', url: 'a.jpg' })).toBe('a.jpg')
    expect(extractImageUrl(['b.jpg', 'c.jpg'])).toBe('b.jpg')
    expect(extractImageUrl(undefined)).toBeUndefined()
  })
})
