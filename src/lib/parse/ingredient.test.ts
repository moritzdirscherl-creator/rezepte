import { describe, expect, it } from 'vitest'
import {
  formatAmount,
  formatQty,
  ingredientsToText,
  parseIngredientLine,
  parseIngredientsText,
  parseNumber,
} from './ingredient'

type Expected = { qty?: number; qtyMax?: number; unit?: string; name: string; note?: string }

const CASES: [string, Expected][] = [
  ['200 g Mehl', { qty: 200, unit: 'g', name: 'Mehl' }],
  ['200g Mehl', { qty: 200, unit: 'g', name: 'Mehl' }],
  ['200 gr. Mehl', { qty: 200, unit: 'g', name: 'Mehl' }],
  ['1 kg Kartoffeln', { qty: 1, unit: 'kg', name: 'Kartoffeln' }],
  ['0,5 l Milch', { qty: 0.5, unit: 'l', name: 'Milch' }],
  ['1/2 l Milch', { qty: 0.5, unit: 'l', name: 'Milch' }],
  ['1/2l Milch', { qty: 0.5, unit: 'l', name: 'Milch' }],
  ['½ Liter Sahne', { qty: 0.5, unit: 'l', name: 'Sahne' }],
  ['250 ml Wasser', { qty: 250, unit: 'ml', name: 'Wasser' }],
  ['1 EL Zucker', { qty: 1, unit: 'EL', name: 'Zucker' }],
  ['1 Eßl. Zucker', { qty: 1, unit: 'EL', name: 'Zucker' }],
  ['2 Essl. Öl', { qty: 2, unit: 'EL', name: 'Öl' }],
  ['1 Teel. Salz', { qty: 1, unit: 'TL', name: 'Salz' }],
  ['1 1/2 TL Backpulver', { qty: 1.5, unit: 'TL', name: 'Backpulver' }],
  ['1½ TL Backpulver', { qty: 1.5, unit: 'TL', name: 'Backpulver' }],
  ['1-2 EL Öl', { qty: 1, qtyMax: 2, unit: 'EL', name: 'Öl' }],
  ['1 – 2 EL Öl', { qty: 1, qtyMax: 2, unit: 'EL', name: 'Öl' }],
  ['2 bis 3 Zwiebeln', { qty: 2, qtyMax: 3, name: 'Zwiebeln' }],
  ['3 Eier', { qty: 3, name: 'Eier' }],
  ['1 Ei', { qty: 1, name: 'Ei' }],
  ['ein Ei', { qty: 1, name: 'Ei' }],
  ['eine Zwiebel', { qty: 1, name: 'Zwiebel' }],
  ['zwei Eier', { qty: 2, name: 'Eier' }],
  ['eine Prise Salz', { qty: 1, unit: 'Prise', name: 'Salz' }],
  ['Prise Salz', { unit: 'Prise', name: 'Salz' }],
  ['1 Msp. Muskat', { qty: 1, unit: 'Msp.', name: 'Muskat' }],
  ['1 Pck. Vanillezucker', { qty: 1, unit: 'Pck.', name: 'Vanillezucker' }],
  ['1 Päckchen Backpulver', { qty: 1, unit: 'Pck.', name: 'Backpulver' }],
  ['2 Pkt. Puddingpulver', { qty: 2, unit: 'Pck.', name: 'Puddingpulver' }],
  ['1 Becher Sahne', { qty: 1, unit: 'Becher', name: 'Sahne' }],
  ['1 Dose Tomaten (400 g)', { qty: 1, unit: 'Dose', name: 'Tomaten', note: '400 g' }],
  ['1 Bund Petersilie', { qty: 1, unit: 'Bund', name: 'Petersilie' }],
  ['2 Zehen Knoblauch', { qty: 2, unit: 'Zehe', name: 'Knoblauch' }],
  ['1 Würfel Hefe', { qty: 1, unit: 'Würfel', name: 'Hefe' }],
  ['6 Blatt Gelatine', { qty: 6, unit: 'Blatt', name: 'Gelatine' }],
  ['1 Tasse Reis', { qty: 1, unit: 'Tasse', name: 'Reis' }],
  ['2 Scheiben Toast', { qty: 2, unit: 'Scheibe', name: 'Toast' }],
  ['1 Handvoll Nüsse', { qty: 1, unit: 'Handvoll', name: 'Nüsse' }],
  ['½ Zitrone', { qty: 0.5, name: 'Zitrone' }],
  ['¼ TL Zimt', { qty: 0.25, unit: 'TL', name: 'Zimt' }],
  ['200 g Butter, weich', { qty: 200, unit: 'g', name: 'Butter', note: 'weich' }],
  ['100 g Schokolade (zartbitter), gehackt', { qty: 100, unit: 'g', name: 'Schokolade', note: 'zartbitter, gehackt' }],
  ['ca. 500 g Kartoffeln', { qty: 500, unit: 'g', name: 'Kartoffeln', note: 'ca.' }],
  ['etwas Salz', { name: 'Salz', note: 'etwas' }],
  ['ein paar Blätter Basilikum', { unit: 'Blatt', name: 'Basilikum', note: 'ein paar' }],
  ['Salz', { name: 'Salz' }],
  ['Salz und Pfeffer', { name: 'Salz und Pfeffer' }],
  ['Salz, Pfeffer', { name: 'Salz, Pfeffer' }],
  ['Salz nach Geschmack', { name: 'Salz', note: 'nach Geschmack' }],
  ['Butter zum Braten', { name: 'Butter', note: 'zum Braten' }],
  ['Puderzucker zum Bestreuen', { name: 'Puderzucker', note: 'zum Bestreuen' }],
  ['Butter für die Form', { name: 'Butter', note: 'für die Form' }],
  ['1 gestrichener TL Salz', { qty: 1, unit: 'TL', name: 'Salz', note: 'gestrichener' }],
  ['2 gehäufte EL Kakao', { qty: 2, unit: 'EL', name: 'Kakao', note: 'gehäufte' }],
  ['2 große Zwiebeln', { qty: 2, name: 'große Zwiebeln' }],
  ['Mehl 500 g', { qty: 500, unit: 'g', name: 'Mehl' }],
  ['Zucker 200gr', { qty: 200, unit: 'g', name: 'Zucker' }],
  ['Eier 3', { qty: 3, name: 'Eier' }],
  ['Mehl Typ 405', { name: 'Mehl Typ 405' }],
  ['- 125 g Quark', { qty: 125, unit: 'g', name: 'Quark' }],
  ['• 2 EL Honig', { qty: 2, unit: 'EL', name: 'Honig' }],
  ['500 g Hackfleisch, halb und halb', { qty: 500, unit: 'g', name: 'Hackfleisch', note: 'halb und halb' }],
  ['1 el zucker', { qty: 1, unit: 'EL', name: 'zucker' }],
  ['3 Tropfen Bittermandelaroma', { qty: 3, unit: 'Tropfen', name: 'Bittermandelaroma' }],
  ['1 Schuss Rum', { qty: 1, unit: 'Schuss', name: 'Rum' }],
]

describe('parseIngredientLine', () => {
  it.each(CASES)('%s', (line, expected) => {
    const parsed = parseIngredientLine(line)
    expect(parsed.raw).toBe(line.trim())
    expect({
      qty: parsed.qty,
      qtyMax: parsed.qtyMax,
      unit: parsed.unit,
      name: parsed.name,
      note: parsed.note,
    }).toEqual({ qty: undefined, qtyMax: undefined, unit: undefined, note: undefined, ...expected })
  })
})

describe('parseNumber', () => {
  it('liest Dezimal, Bruch und gemischte Zahl', () => {
    expect(parseNumber('0,5')).toBe(0.5)
    expect(parseNumber('3/4')).toBe(0.75)
    expect(parseNumber('2 1/2')).toBe(2.5)
    expect(parseNumber('1/0')).toBeUndefined()
    expect(parseNumber('abc')).toBeUndefined()
  })
})

describe('parseIngredientsText / ingredientsToText', () => {
  const text = `Für den Teig:
250 g Mehl
125 g Butter

Für die Füllung:
500 g Äpfel
Zimt`

  it('erkennt Gruppen', () => {
    const groups = parseIngredientsText(text)
    expect(groups).toHaveLength(2)
    expect(groups[0].group).toBe('Für den Teig')
    expect(groups[0].items.map((i) => i.name)).toEqual(['Mehl', 'Butter'])
    expect(groups[1].group).toBe('Für die Füllung')
    expect(groups[1].items.map((i) => i.name)).toEqual(['Äpfel', 'Zimt'])
  })

  it('ist verlustfrei umkehrbar', () => {
    expect(ingredientsToText(parseIngredientsText(text))).toBe(text)
  })

  it('Zutaten ohne Überschrift landen in einer Gruppe ohne Namen', () => {
    const groups = parseIngredientsText('1 Ei\n\n2 EL Milch')
    expect(groups).toHaveLength(1)
    expect(groups[0].group).toBeUndefined()
    expect(groups[0].items).toHaveLength(2)
  })
})

describe('formatQty / formatAmount', () => {
  it('zeigt Brüche bei Löffeln und Stück', () => {
    expect(formatQty(0.5, 'EL')).toBe('½')
    expect(formatQty(1.5, 'TL')).toBe('1½')
    expect(formatQty(0.25, undefined)).toBe('¼')
  })
  it('zeigt Dezimalkomma bei Gramm', () => {
    expect(formatQty(0.5, 'g')).toBe('0,5')
    expect(formatQty(125, 'g')).toBe('125')
  })
  it('rundet nur umgerechnete Mengen', () => {
    expect(formatQty(112, 'g')).toBe('112')
    expect(formatQty(112, 'g', true)).toBe('110')
    expect(formatQty(1 / 3, 'TL', true)).toBe('⅓')
  })
  it('formatiert Bereiche mit Faktor', () => {
    expect(formatAmount(parseIngredientLine('1-2 EL Öl'))).toBe('1–2 EL')
    expect(formatAmount(parseIngredientLine('200 g Mehl'), 2)).toBe('400 g')
    expect(formatAmount(parseIngredientLine('1 Ei'), 1.5)).toBe('1½')
    expect(formatAmount(parseIngredientLine('Salz'))).toBe('')
    expect(formatAmount(parseIngredientLine('Prise Salz'))).toBe('Prise')
  })
})
