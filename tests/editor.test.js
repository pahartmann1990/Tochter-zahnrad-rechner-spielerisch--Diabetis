const assert = require('assert');
const Editor = require('../app/js/engine/editor.js');

let passed = 0;
function test(name, fn) {
  try { fn(); console.log('  ✔ ' + name); passed++; }
  catch (error) { console.error('  ✘ ' + name); throw error; }
}

console.log('Editor-Tests:');

test('Command-Stack behält mindestens 100 Schritte und stellt 20 Aktionen exakt wieder her', () => {
  const document = Editor.createDocument();
  const history = Editor.createHistory(100);
  const start = Editor.stableStringify(document);
  for (let i = 0; i < 20; i++) {
    Editor.execute(history, document, Editor.addObjectCommand(Editor.createRectangle(i, i, 10, 5, 'cut')));
  }
  const after = Editor.stableStringify(document);
  assert.equal(document.objects.length, 20);
  for (let i = 0; i < 20; i++) assert.equal(Editor.undo(history, document), true);
  assert.equal(Editor.stableStringify(document), start);
  for (let i = 0; i < 20; i++) assert.equal(Editor.redo(history, document), true);
  assert.equal(Editor.stableStringify(document), after);
  for (let i = 20; i < 130; i++) {
    Editor.execute(history, document, Editor.addObjectCommand(Editor.createRectangle(i, i, 2, 2, 'cut')));
  }
  assert.equal(history.undo.length, 100);
});

test('Rasterfang rundet auf 0,5 mm', () => {
  assert.equal(Editor.snap(10.24), 10);
  assert.equal(Editor.snap(10.26), 10.5);
  assert.deepEqual(Editor.snapPoint([3.76, -1.24]), [4, -1]);
});

test('alle geforderten Formen erzeugen gültige Pfade und Linientypen', () => {
  const shapes = [
    Editor.createRectangle(0, 0, 20, 10, 'cut'),
    Editor.createEllipse(0, 0, 20, 10, 'mountain'),
    Editor.createStar(10, 10, 8, 3, 5, 'valley'),
    Editor.createHeart(10, 10, 20, 18, 'score'),
    Editor.createPolygon(10, 10, 8, 6, 'print'),
    Editor.createBezier([[0, 0], [10, 5], [20, 5], [30, 0]], 'cut')
  ];
  for (const shape of shapes) {
    assert.ok(shape.id);
    assert.ok(shape.d.startsWith('M '));
    assert.ok(['cut', 'mountain', 'valley', 'score', 'print'].includes(shape.lineType));
  }
  assert.equal(shapes[2].type, 'star');
  assert.equal(shapes[4].type, 'polygon');
  assert.equal(shapes[5].type, 'bezier');
});

test('Transformieren verschiebt, dreht und skaliert ohne Ursprung zu verlieren', () => {
  const shape = Editor.createRectangle(10, 20, 30, 15, 'cut');
  const moved = Editor.transformObject(shape, { dx: 2.5, dy: -1, rotation: 45, scaleX: 2, scaleY: 0.5 });
  assert.equal(moved.transform.x, 2.5);
  assert.equal(moved.transform.y, -1);
  assert.equal(moved.transform.rotation, 45);
  assert.equal(moved.transform.scaleX, 2);
  assert.equal(moved.transform.scaleY, 0.5);
  assert.deepEqual(shape.transform, { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 });
});

test('transformierte Bounds berücksichtigen Skalierung um das Zentrum und Drehung', () => {
  const rect = Editor.createRectangle(10, 20, 30, 10, 'cut');
  const transformed = Editor.transformObject(rect, { dx: 5, dy: -2, rotation: 90, scaleX: 2, scaleY: 1 });
  assert.deepEqual(Editor.transformedBounds(transformed), { x: 25, y: -7, width: 10, height: 60 });
  assert.deepEqual(Editor.inverseTransformPoint(Editor.transformPoint([10, 20], transformed), transformed), [10, 20]);
});

test('Klebelasche entsteht an einer Rechteckkante mit Breite, Einzug und Winkel', () => {
  const rect = Editor.createRectangle(10, 20, 30, 15, 'cut');
  const tab = Editor.createGlueTab(rect, 1, { width: 8, inset: 2, angle: 70 });
  assert.equal(tab.type, 'glueTab');
  assert.equal(tab.parentId, rect.id);
  assert.equal(tab.edgeIndex, 1);
  assert.deepEqual(tab.params, { width: 8, inset: 2, angle: 70 });
  assert.ok(tab.d.endsWith(' Z'));
  assert.ok(tab.cutD.startsWith('M '));
  assert.ok(tab.foldD.startsWith('M '));
  assert.ok(tab.points.length >= 4);
  const document = Editor.createDocument([rect, tab]);
  const history = Editor.createHistory();
  Editor.execute(history, document, Editor.removeObjectCommand(rect));
  assert.equal(document.objects.length, 0);
  Editor.undo(history, document);
  assert.equal(document.objects.length, 2);
});

test('PFS-Laden weist beschädigte Editorobjekte kontrolliert zurück', () => {
  assert.throws(() => Editor.deserializeDocument([]), /Dokument/i);
  assert.throws(() => Editor.deserializeDocument({ version: 1, objects: {} }), /Objektliste/i);
  assert.throws(() => Editor.deserializeDocument({ version: 1, objects: [{ id: 'kaputt', type: 'rectangle', d: '', points: [] }] }), /ungültig/i);
  const rect = Editor.createRectangle(0, 0, 10, 10, 'cut');
  assert.throws(() => Editor.deserializeDocument({ version: 1, objects: [rect, { ...rect }] }), /IDs/i);
  const tab = Editor.createGlueTab(rect, 0, { width: 4, inset: 1, angle: 70 });
  tab.edgeIndex = 99;
  assert.throws(() => Editor.deserializeDocument({ version: 1, objects: [rect, tab] }), /Kante/i);
  const invalidTab = Editor.createGlueTab(rect, 0, { width: 4, inset: 1, angle: 70 });
  invalidTab.params = { width: -100, inset: -3, angle: 999 };
  assert.throws(() => Editor.deserializeDocument({ version: 1, objects: [rect, invalidTab] }), /Klebelasche/i);
});

test('PFS-Roundtrip erhält Stern, Rechtecklasche und Transformationen', () => {
  const document = Editor.createDocument();
  const star = Editor.createStar(40, 40, 15, 7, 5, 'cut');
  const rect = Editor.createRectangle(10, 10, 25, 15, 'mountain');
  document.objects.push(star, rect, Editor.createGlueTab(rect, 2, { width: 7, inset: 1.5, angle: 65 }));
  document.objects[0] = Editor.transformObject(star, { dx: 3, dy: 2, rotation: 12, scaleX: 1.2, scaleY: 0.8 });
  const pfs = { format: 'pfs', version: 1, vorlage: { id: 'vfold', parameter: {} }, editor: Editor.serializeDocument(document) };
  const restored = Editor.deserializeDocument(JSON.parse(JSON.stringify(pfs)).editor);
  assert.equal(Editor.stableStringify(restored), Editor.stableStringify(document));
});

console.log(`\nAlle ${passed} Editor-Tests bestanden ✓`);
