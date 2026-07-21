// ============================================================
// tests/smoketest.js – Pflicht-Smoke-Test (AGENTS.md / T-001)
// Voraussetzung:  npm i playwright   (einmalig, z. B. im Home)
// Ausführen:      node tests/smoketest.js
// Prüft: App lädt per file://, alle Vorlagen rendern 2D + 3D,
// Öffnungs-Regler funktioniert, KEINE Konsolenfehler.
// ============================================================

const path = require('path');
const { chromium } = require('playwright');

(async () => {
  // erst vorinstalliertes Chromium probieren (Claude-Code-Umgebung), sonst Standard
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
    .catch(() => chromium.launch());
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });

  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  const indexHtml = path.resolve(__dirname, '../app/index.html');
  await page.goto('file://' + indexHtml);
  await page.waitForTimeout(1500);

  const canvas3d = await page.locator('#three-container canvas').count();
  const fallbackHidden = await page.locator('#three-fallback').isHidden();
  if (!canvas3d || !fallbackHidden) errors.push('3D-Vorschau fehlt oder Fallback sichtbar');

  const tpl = page.locator('#template-list button');
  const anzahl = await tpl.count();
  if (anzahl < 4) errors.push(`nur ${anzahl} Vorlagen gefunden`);

  for (let i = 0; i < anzahl; i++) {
    await tpl.nth(i).click();
    await page.waitForTimeout(300);
    for (const v of ['0', '50', '100']) {
      await page.locator('#slider-t').fill(v);
      await page.waitForTimeout(100);
    }
    const paths = await page.locator('#svgwrap path').count();
    if (paths < 5) errors.push(`Vorlage ${i}: nur ${paths} SVG-Pfade`);
    console.log(`  Vorlage ${i}: ${paths} SVG-Pfade ✓`);
  }

  await browser.close();
  if (errors.length) {
    console.error('SMOKE-TEST FEHLGESCHLAGEN:\n' + errors.join('\n'));
    process.exit(1);
  }
  console.log('Smoke-Test bestanden ✓ (keine Konsolenfehler)');
})().catch(e => { console.error('Testlauf abgebrochen:', e.message); process.exit(1); });
