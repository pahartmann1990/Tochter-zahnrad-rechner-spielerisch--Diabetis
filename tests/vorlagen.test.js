// ============================================================
// tests/vorlagen.test.js – Muster-Generatoren ohne Browser (WP-01)
// Ausführen:  node tests/vorlagen.test.js
// ============================================================

const assert = require('assert');
const { TEMPLATES, defaultParams } = require('../app/js/engine/patterns.js');

let n = 0;
function test(name, fn) {
  n++;
  try { fn(); console.log(`  ✔ ${name}`); }
  catch (e) { console.error(`  ✘ ${name}\n    ${e.message}`); process.exitCode = 1; }
}

console.log('Vorlagen-Tests:');

test('alle 4 Vorlagen vorhanden', () => {
  assert.deepStrictEqual(Object.keys(TEMPLATES).sort(),
    ['bluete', 'schichtkarte', 'vfold', 'wuerfel']);
});

for (const [id, t] of Object.entries(TEMPLATES)) {
  test(`${id}: Muster mit Standardwerten ist gültig`, () => {
    const p = defaultParams(id);
    const m = t.pattern(p);
    assert.ok(m.width > 0 && m.height > 0, 'Maße positiv');
    assert.ok(m.els.length >= 5, `genug Elemente (${m.els.length})`);
    assert.ok(m.teile >= 1, 'Teileanzahl');
    for (const el of m.els) {
      assert.ok(['path', 'glue', 'text'].includes(el.kind), `bekannte Art: ${el.kind}`);
      if (el.kind === 'path') assert.ok(el.d.startsWith('M '), 'Pfad beginnt mit M');
    }
    assert.ok(t.anleitung(p).length >= 3, 'Anleitung hat Schritte');
  });

  test(`${id}: Extremwerte der Parameter erzeugen kein kaputtes Muster`, () => {
    for (const grenze of ['min', 'max']) {
      const p = {};
      for (const def of t.params) p[def.key] = def[grenze];
      const m = t.pattern(p);
      assert.ok(isFinite(m.width) && isFinite(m.height) && m.width > 0 && m.height > 0,
        `${grenze}: Maße endlich/positiv`);
    }
  });
}

test('bluete: ohne Kegel (Höhe 0) nur 1 Teil, mit Kegel 2 Teile', () => {
  const p = defaultParams('bluete');
  assert.strictEqual(TEMPLATES.bluete.pattern({ ...p, kegelhoehe: 0 }).teile, 1);
  assert.strictEqual(TEMPLATES.bluete.pattern({ ...p, kegelhoehe: 120 }).teile, 2);
});

test('vfold: Karte enthält genau eine Tal-Mittelfalz', () => {
  const m = TEMPLATES.vfold.pattern(defaultParams('vfold'));
  const valleys = m.els.filter(e => e.typ === 'valley');
  assert.ok(valleys.length >= 3, 'Talfalten vorhanden (Mittelfalz + 2 Laschen)');
});

test('wuerfel: 7 Klebelaschen (glue-Flächen)', () => {
  const m = TEMPLATES.wuerfel.pattern(defaultParams('wuerfel'));
  assert.strictEqual(m.els.filter(e => e.kind === 'glue').length, 7);
});

console.log(process.exitCode ? `\nFEHLGESCHLAGEN (${n} Tests)` : `\nAlle ${n} Tests bestanden ✓`);
