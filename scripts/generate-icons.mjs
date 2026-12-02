// Erzeugt die PNG-Icons der PWA aus den SVG-Vorlagen: node scripts/generate-icons.mjs
import { readFileSync } from 'node:fs'
import { chromium } from 'playwright'

const root = new URL('..', import.meta.url)
const svg = readFileSync(new URL('public/icon.svg', root), 'utf8')
const maskable = readFileSync(new URL('scripts/icon-maskable.svg', root), 'utf8')

const targets = [
  ['public/pwa-192.png', svg, 192, true],
  ['public/pwa-512.png', svg, 512, true],
  ['public/pwa-maskable-512.png', maskable, 512, false],
  ['public/apple-touch-icon.png', maskable, 180, false],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [file, source, size, transparent] of targets) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${source.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`,
  )
  await page.screenshot({ path: new URL(file, root).pathname, omitBackground: transparent })
  console.log('✓', file)
}
await browser.close()
