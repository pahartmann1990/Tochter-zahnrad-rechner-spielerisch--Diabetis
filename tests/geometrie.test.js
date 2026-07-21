// ============================================================
// tests/geometrie.test.js – Geometrietests der Engine (WP-01)
// Ausführen:  node tests/geometrie.test.js
// Kein Framework nötig – bei Fehler Exit-Code 1.
// ============================================================

const assert = require('assert');
const G = require('../app/js/engine/geometry.js');

let n = 0;
function test(name, fn) {
  n++;
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (e) { console.error(`  ✘ ${name}\n    ${e.message}`); process.exitCode = 1; }
}
const nah = (ist, soll, tol, msg) =>
  assert.ok(Math.abs(ist - soll) <= tol, `${msg}: ist ${ist}, soll ${soll} ±${tol}`);

console.log('Engine-Geometrietests:');

test('Kegel-Abwicklung r=35, h=120 → Mantellinie 125, Sektor ≈ 100,8°', () => {
  const a = G.kegelAbwicklung(35, 120);
  nah(a.mantellinie, 125, 1e-9, 'Mantellinie');
  nah(a.sektorwinkelDeg, 100.8, 0.01, 'Sektorwinkel');
});

test('Kegel-Abwicklung: Bogenlänge des Sektors = Umfang der Kegelöffnung', () => {
  const r = 42, h = 90;
  const a = G.kegelAbwicklung(r, h);
  const bogen = a.mantellinie * a.sektorwinkelDeg * G.D2R;
  nah(bogen, 2 * Math.PI * r, 1e-9, 'Bogenlänge');
});

test('V-Faltung: Karte flach offen (θ=180°) → Mittelfalz liegt flach (y=1, z=0)', () => {
  const m = G.vfoldMittelfalz(55 * G.D2R, Math.PI);
  nah(m.y, 1, 1e-9, 'y');
  nah(m.z, 0, 1e-9, 'z');
});

test('V-Faltung: Karte geschlossen (θ→0) → Mittelfalz bei 2β (flach gefaltet)', () => {
  const beta = 55 * G.D2R;
  const m = G.vfoldMittelfalz(beta, 0);
  nah(m.y, Math.cos(2 * beta), 1e-9, 'y = cos(2β)');
  nah(m.z, Math.sin(2 * beta), 1e-9, 'z = sin(2β)');
});

test('V-Faltung: Mittelfalz-Vektor ist immer Einheitsvektor', () => {
  for (let t = 0.05; t <= 1; t += 0.05) {
    const m = G.vfoldMittelfalz(40 * G.D2R, t * Math.PI);
    nah(Math.hypot(m.y, m.z), 1, 1e-9, `Betrag bei t=${t.toFixed(2)}`);
  }
});

test('Ringraster: 8 Blätter an r=35 überlappen nicht', () => {
  const w = G.maxBlattbreite(35, 8);
  assert.ok(w < 2 * 35 * Math.sin(Math.PI / 8), 'Breite unter Sehnenlänge');
  assert.ok(w > 0, 'Breite positiv');
});

test('Schlitzbreite = Materialstärke + Toleranz', () => {
  nah(G.schlitzbreite(1.0), 1.1, 1e-9, 'Standard-Toleranz');
  nah(G.schlitzbreite(0.3, 0.2), 0.5, 1e-9, 'eigene Toleranz');
});

console.log(process.exitCode ? `\nFEHLGESCHLAGEN (${n} Tests)` : `\nAlle ${n} Tests bestanden ✓`);
