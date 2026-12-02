// Erzeugt ein Beispielfoto eines Rezeptzettels für die E2E-Tests: node scripts/make-test-note.mjs
import { chromium } from 'playwright'

const html = `<html><body style="margin:0;background:#8a7a68;display:flex;align-items:center;justify-content:center;height:100vh">
<div style="width:560px;padding:40px 48px;background:#fdf8e8;transform:rotate(-2deg);box-shadow:0 10px 30px rgba(0,0,0,.35);
 font-family:'Bitstream Charter',serif;font-style:italic;color:#1d2a5a;font-size:26px;line-height:44px;
 background-image:repeating-linear-gradient(transparent 0 43px,#b9cbe0 43px 44px)">
<div style="font-size:34px;margin-bottom:8px;text-decoration:underline">Gulasch (für 6 Personen)</div>
1 kg Rindfleisch<br>500 g Zwiebeln<br>2 EL Paprika edelsüß<br>Salz, Pfeffer, Kümmel<br>
Zwiebeln in Würfel schneiden und in<br>Schmalz goldbraun anbraten.<br>Fleisch dazu, 2 Std. schmoren.<br>
<span style="color:#7a2020">Tipp: am nächsten Tag schmeckt es besser!</span>
</div></body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 800, height: 1000 } })
await page.setContent(html)
await page.screenshot({ path: new URL('../e2e/fixtures/zettel.jpg', import.meta.url).pathname, type: 'jpeg', quality: 80 })
await browser.close()
console.log('✓ e2e/fixtures/zettel.jpg')
