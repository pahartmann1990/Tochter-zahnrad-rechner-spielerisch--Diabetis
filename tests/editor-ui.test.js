const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('file://' + path.resolve(__dirname, '../app/index.html'));
  await page.waitForTimeout(500);

  console.log('Editor-UI-Abnahmetest:');
  const start = await page.evaluate(() => JSON.stringify(currentProjectData()));
  await page.evaluate(() => {
    for (let i = 0; i < 20; i++) {
      executeEditor(PfsEditor.addObjectCommand(PfsEditor.createRectangle(i, i, 10, 5, 'cut')));
    }
  });
  const after20 = await page.evaluate(() => JSON.stringify(currentProjectData()));
  for (let i = 0; i < 20; i++) await page.locator('#btn-undo').click();
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), start, '20× Undo muss den Ausgangszustand wiederherstellen');
  for (let i = 0; i < 20; i++) await page.locator('#btn-redo').click();
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), after20, '20× Redo muss den Zustand exakt wiederherstellen');
  console.log('  ✔ 20 Aktionen, 20× Undo und 20× Redo ergeben identisches .pfs-JSON');

  const canvas = await page.locator('#svgwrap').boundingBox();
  await page.locator('.toolbtn[data-tool=star]').click();
  await page.mouse.move(canvas.x + 150, canvas.y + 150);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 230, canvas.y + 230, { steps: 6 });
  await page.mouse.up();
  await page.locator('.toolbtn[data-tool=rectangle]').click();
  await page.mouse.move(canvas.x + 260, canvas.y + 160);
  await page.mouse.down();
  await page.mouse.move(canvas.x + 350, canvas.y + 225, { steps: 6 });
  await page.mouse.up();
  await page.locator('.toolbtn[data-tool=select]').click();
  const rectanglePath = page.locator('[data-editor-id]').last();
  const rectangleBox = await rectanglePath.boundingBox();
  await page.mouse.click(rectangleBox.x + rectangleBox.width / 2, rectangleBox.y + rectangleBox.height / 2);
  await page.locator('#editor-rotation').fill('30');
  await page.locator('#editor-rotation').press('Enter');
  await page.locator('.toolbtn[data-tool=glue]').click();
  const transformedRectangleBox = await page.locator('[data-editor-id]').last().boundingBox();
  await page.mouse.click(transformedRectangleBox.x + transformedRectangleBox.width, transformedRectangleBox.y + transformedRectangleBox.height / 2);
  assert.equal(await page.evaluate(() => state.editor.objects.at(-3).type), 'star');
  assert.equal(await page.evaluate(() => state.editor.objects.at(-2).type), 'rectangle');
  assert.equal(await page.evaluate(() => state.editor.objects.at(-1).type), 'glueTab');
  const tabId = await page.evaluate(() => state.editor.objects.at(-1).id);
  assert.equal(await page.locator(`[data-editor-id="${tabId}"][data-linetype=cut]`).count(), 1);
  assert.equal(await page.locator(`[data-editor-id="${tabId}"][data-linetype=score]`).count(), 1);

  const project = await page.evaluate(() => currentProjectData());
  project.zukunft = { keep: true };
  project.material.zukunft = 'behalten';
  project.vorlage.zukunft = { schema: 2 };
  project.vorlage.parameter.zukunft = 42;
  const temp = path.join(os.tmpdir(), `wp02-${Date.now()}.pfs.json`);
  fs.writeFileSync(temp, JSON.stringify(project, null, 2));
  await page.locator('#btn-neu').click();
  await page.locator('#pfs-input').setInputFiles(temp);
  await page.waitForFunction(() => state.editor.objects.length === 23);
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), JSON.stringify(project));
  assert.equal(await page.evaluate(() => state.editor.objects.length), 23);
  const freshPage = await browser.newPage({ viewport: { width: 1500, height: 900 }, acceptDownloads: true });
  await freshPage.goto('file://' + path.resolve(__dirname, '../app/index.html'));
  await freshPage.locator('#pfs-input').setInputFiles(temp);
  await freshPage.waitForFunction(() => state.editor.objects.length === 23);
  assert.equal(await freshPage.evaluate(() => JSON.stringify(currentProjectData())), JSON.stringify(project));
  const downloadPromise = freshPage.waitForEvent('download');
  await freshPage.locator('#btn-speichern').click();
  const savedDownload = await downloadPromise;
  const savedPath = await savedDownload.path();
  assert.equal(fs.readFileSync(savedPath, 'utf8'), JSON.stringify(project, null, 2));
  await freshPage.close();
  fs.unlinkSync(temp);
  console.log('  ✔ Stern und Rechteck-Lasche bleiben nach Speichern/Laden vollständig erhalten');

  await page.locator('.toolbtn[data-tool=select]').click();
  await page.locator('[data-editor-id]').nth(20).click();
  assert.equal(await page.locator('.selection-box').count(), 1);
  assert.equal(await page.locator('.selection-handle').count(), 1);
  assert.equal(await page.locator('.rotation-handle').count(), 1);
  await page.locator('#editor-rotation').fill('30');
  await page.locator('#editor-rotation').press('Enter');
  assert.equal(await page.evaluate(() => state.editor.objects.find(o => o.id === state.selectedObject).transform.rotation), 30);
  console.log('  ✔ Auswahl zeigt Verschiebe-/Skalier-/Drehgriffe und übernimmt Transformationen');

  const selectedBeforeEscape = await page.evaluate(() => JSON.stringify(state.editor.objects.find(o => o.id === state.selectedObject)));
  const selectedPathBox = await page.locator(`[data-editor-id="${await page.evaluate(() => state.selectedObject)}"]`).first().boundingBox();
  await page.mouse.move(selectedPathBox.x + selectedPathBox.width / 2, selectedPathBox.y + selectedPathBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(selectedPathBox.x + selectedPathBox.width / 2 + 40, selectedPathBox.y + selectedPathBox.height / 2 + 20);
  await page.keyboard.press('Escape');
  await page.mouse.up();
  assert.equal(await page.evaluate(() => JSON.stringify(state.editor.objects.find(o => o.id === state.selectedObject))), selectedBeforeEscape);
  console.log('  ✔ Escape verwirft eine laufende Transformation ohne versteckte Zustandsänderung');

  const rotatedScaleHandle = await page.locator('.selection-handle').boundingBox();
  await page.mouse.move(rotatedScaleHandle.x + rotatedScaleHandle.width / 2, rotatedScaleHandle.y + rotatedScaleHandle.height / 2);
  await page.mouse.down();
  await page.mouse.move(rotatedScaleHandle.x + rotatedScaleHandle.width / 2 + 29, rotatedScaleHandle.y + rotatedScaleHandle.height / 2 + 17);
  await page.mouse.up();
  const rotatedSnappedBounds = await page.evaluate(() => PfsEditor.transformedBounds(state.editor.objects.find(o => o.id === state.selectedObject)));
  assert.equal(Number.isInteger(rotatedSnappedBounds.width * 2), true);
  assert.equal(Number.isInteger(rotatedSnappedBounds.height * 2), true);

  const plainRectangle = page.locator('[data-editor-id]').first();
  const plainRectangleBox = await plainRectangle.boundingBox();
  await page.mouse.click(plainRectangleBox.x + plainRectangleBox.width / 2, plainRectangleBox.y + plainRectangleBox.height / 2);
  const scaleHandleBox = await page.locator('.selection-handle').boundingBox();
  await page.mouse.move(scaleHandleBox.x + scaleHandleBox.width / 2, scaleHandleBox.y + scaleHandleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(scaleHandleBox.x + scaleHandleBox.width / 2 + 37, scaleHandleBox.y + scaleHandleBox.height / 2 + 23);
  await page.mouse.up();
  const snappedBounds = await page.evaluate(() => PfsEditor.transformedBounds(state.editor.objects.find(o => o.id === state.selectedObject)));
  assert.equal(Number.isInteger(snappedBounds.width * 2), true);
  assert.equal(Number.isInteger(snappedBounds.height * 2), true);
  console.log('  ✔ Skalieren richtet resultierende Maße am 0,5-mm-Raster aus');

  const beforeInvalidLoad = await page.evaluate(() => JSON.stringify(currentProjectData()));
  const invalid = JSON.parse(beforeInvalidLoad);
  invalid.editor.objects = [{ id: 'defekt', type: 'rectangle', lineType: 'cut', points: [], d: '' }];
  const invalidPath = path.join(os.tmpdir(), `wp02-invalid-${Date.now()}.pfs.json`);
  fs.writeFileSync(invalidPath, JSON.stringify(invalid));
  const invalidDialog = page.waitForEvent('dialog');
  await page.locator('#pfs-input').setInputFiles(invalidPath);
  await (await invalidDialog).dismiss();
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), beforeInvalidLoad);
  fs.unlinkSync(invalidPath);
  console.log('  ✔ Fehlerhaftes PFS wird atomar abgelehnt und verändert das offene Projekt nicht');

  const invalidParams = JSON.parse(beforeInvalidLoad);
  invalidParams.vorlage.parameter[Object.keys(invalidParams.vorlage.parameter)[0]] = 'nicht-numerisch';
  const invalidParamsPath = path.join(os.tmpdir(), `wp02-invalid-params-${Date.now()}.pfs.json`);
  fs.writeFileSync(invalidParamsPath, JSON.stringify(invalidParams));
  const parameterDialog = page.waitForEvent('dialog');
  await page.locator('#pfs-input').setInputFiles(invalidParamsPath);
  await (await parameterDialog).dismiss();
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), beforeInvalidLoad);
  fs.unlinkSync(invalidParamsPath);

  const invalidExternalImage = JSON.parse(beforeInvalidLoad);
  invalidExternalImage.bilder = [{ id: 'remote', daten: 'http://127.0.0.1:65534/tracker.png',
    x: 1, y: 1, breite: 10, hoehe: 10 }];
  const invalidExternalPath = path.join(os.tmpdir(), `wp02-invalid-external-${Date.now()}.pfs.json`);
  fs.writeFileSync(invalidExternalPath, JSON.stringify(invalidExternalImage));
  const outbound = [];
  const requestListener = request => { if (request.url().includes('tracker.png')) outbound.push(request.url()); };
  page.on('request', requestListener);
  const imageDialog = page.waitForEvent('dialog');
  await page.locator('#pfs-input').setInputFiles(invalidExternalPath);
  await (await imageDialog).dismiss();
  page.off('request', requestListener);
  assert.deepEqual(outbound, []);
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), beforeInvalidLoad);
  fs.unlinkSync(invalidExternalPath);

  const invalidSemantic = JSON.parse(beforeInvalidLoad);
  invalidSemantic.material.staerke_mm = -1;
  invalidSemantic.eigeneLinien = [{ typ: 'cut', punkte: [] }];
  const invalidSemanticPath = path.join(os.tmpdir(), `wp02-invalid-semantic-${Date.now()}.pfs.json`);
  fs.writeFileSync(invalidSemanticPath, JSON.stringify(invalidSemantic));
  const semanticDialog = page.waitForEvent('dialog');
  await page.locator('#pfs-input').setInputFiles(invalidSemanticPath);
  await (await semanticDialog).dismiss();
  assert.equal(await page.evaluate(() => JSON.stringify(currentProjectData())), beforeInvalidLoad);
  fs.unlinkSync(invalidSemanticPath);

  const legacyPage = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await legacyPage.goto('file://' + path.resolve(__dirname, '../app/index.html'));
  await legacyPage.evaluate(() => {
    state.userLines = [{ typ: 'cut', punkte: [[1, 1], [2, 2]] }];
    executeEditor(PfsEditor.addObjectCommand(PfsEditor.createRectangle(1, 1, 5, 5, 'cut')));
  });
  await legacyPage.locator('#btn-linien-leeren').click();
  await legacyPage.locator('#btn-undo').click();
  assert.deepEqual(await legacyPage.evaluate(() => ({ legacy: state.userLines.length, editor: state.editor.objects.length })), { legacy: 1, editor: 1 });
  await legacyPage.locator('.toolbtn[data-tool=cut]').click();
  const legacyCanvas = await legacyPage.locator('#svgwrap').boundingBox();
  await legacyPage.mouse.click(legacyCanvas.x + 100, legacyCanvas.y + 100);
  await legacyPage.mouse.click(legacyCanvas.x + 140, legacyCanvas.y + 130);
  assert.equal(await legacyPage.evaluate(() => state.editor.objects.find(item => item.id === state.selectedObject)?.type), 'polyline');
  await legacyPage.evaluate(() => {
    state.images = [{ id: 'undo-image', daten: 'data:image/png;base64,AA==', x: 1, y: 1,
      breite: 10, hoehe: 10, ratio: 1 }];
    state.selectedImage = 'undo-image';
    updateImagePanel(); render2D();
  });
  await legacyPage.locator('#btn-bild-loeschen').click();
  await legacyPage.locator('#btn-undo').click();
  assert.equal(await legacyPage.evaluate(() => state.images.length), 1);
  await legacyPage.close();
  console.log('  ✔ Leeren/Bilder unterstützen Undo und neu erzeugte Linien werden ausgewählt');

  assert.deepEqual(errors, []);
  await browser.close();
  console.log('Editor-UI-Abnahmetest bestanden ✓');
})().catch(error => { console.error(error); process.exit(1); });
