import { describe, expect, it } from 'vitest'
import { bookmarkletCode, decodeBookmarkletPayload } from './bookmarklet'
import { findRecipeNode, mapSchemaRecipe } from './parse/jsonld'

describe('Lesezeichen-Helfer', () => {
  it('liest JSON-LD einer Seite und übergibt es per URL an die App', () => {
    document.head.innerHTML = `<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@graph': [{ '@type': 'WebPage' }, { '@type': 'Recipe', name: 'Schäufele', recipeIngredient: ['1 kg Schweineschulter'], review: [{ x: 1 }] }],
    })}</script>`
    let opened = ''
    window.open = ((url: string) => {
      opened = url
      return null
    }) as typeof window.open
    const href = bookmarkletCode('https://example.github.io/rezepte/')
    expect(href.startsWith('javascript:')).toBe(true)
    new Function(decodeURIComponent(href.slice('javascript:'.length)))()
    expect(opened.startsWith('https://example.github.io/rezepte/#/neu/link?daten=')).toBe(true)
    const b64 = decodeURIComponent(opened.split('daten=')[1])
    const payload = decodeBookmarkletPayload(b64)!
    expect(payload.r.review).toBeUndefined()
    const draft = mapSchemaRecipe(findRecipeNode(payload.r)!, payload.u)
    expect(draft.fields.title).toBe('Schäufele')
    expect(draft.fields.ingredients[0].items[0]).toMatchObject({ qty: 1, unit: 'kg', name: 'Schweineschulter' })
  })

  it('ignoriert kaputte Daten', () => {
    expect(decodeBookmarkletPayload('%%%')).toBeUndefined()
  })
})
