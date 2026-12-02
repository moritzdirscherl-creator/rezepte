/**
 * Lesezeichen-Helfer: läuft auf der Rezeptseite selbst (dort gibt es kein CORS-Problem),
 * liest die strukturierten Rezeptdaten (JSON-LD) und öffnet damit die App.
 */
export function bookmarkletCode(appUrl: string): string {
  const code = `(()=>{const K=['@type','name','headline','description','recipeYield','prepTime','cookTime','totalTime','recipeIngredient','recipeInstructions','image','keywords','recipeCategory','recipeCuisine','url'];const all=[];document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{try{all.push(JSON.parse(s.textContent))}catch(e){}});const isR=n=>{const t=n&&n['@type'];return t==='Recipe'||(Array.isArray(t)&&t.includes('Recipe'))};const find=(n,d)=>{if(!n||typeof n!=='object'||d>8)return null;if(Array.isArray(n)){for(const x of n){const r=find(x,d+1);if(r)return r}return null}if(isR(n))return n;for(const k of ['@graph','mainEntity','mainEntityOfPage','itemListElement']){if(n[k]){const r=find(n[k],d+1);if(r)return r}}return null};const r=find(all,0);if(!r){alert('Auf dieser Seite wurden keine Rezeptdaten gefunden. Bitte den Rezepttext markieren, kopieren und in der Rezepte-App einfügen.');return}const o={};K.forEach(k=>{if(r[k]!==undefined)o[k]=r[k]});const j=JSON.stringify({r:o,u:location.href});const b=btoa(unescape(encodeURIComponent(j)));window.open(${JSON.stringify(appUrl)}+'#/neu/link?daten='+encodeURIComponent(b),'_blank')})()`
  return `javascript:${encodeURIComponent(code)}`
}

export interface BookmarkletPayload {
  r: Record<string, unknown>
  u?: string
}

export function decodeBookmarkletPayload(b64: string): BookmarkletPayload | undefined {
  try {
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
    const data = JSON.parse(new TextDecoder().decode(bytes))
    if (data && typeof data === 'object' && data.r && typeof data.r === 'object') return data as BookmarkletPayload
  } catch {
    // ungültige Daten
  }
  return undefined
}
