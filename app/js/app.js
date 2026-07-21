// ============================================================
// app.js – UI, 2D-Ansicht, Werkzeuge, Speichern/Laden, Export, Druck
// Klassisches Skript: TEMPLATES/defaultParams kommen aus templates.js,
// Fold3D aus fold3d.js (gleicher globaler Geltungsbereich).
// ============================================================

const SVGNS = 'http://www.w3.org/2000/svg';

// Linienstile werden als Attribute gesetzt (nicht CSS), damit der
// SVG-Export ohne Stylesheet funktioniert.
const LINE_STYLE = {
  cut:        { stroke: '#111111', dash: '' },
  mountain:   { stroke: '#d33333', dash: '3.5 1.5 0.8 1.5' },
  valley:     { stroke: '#2266cc', dash: '2.5 2' },
  score:      { stroke: '#999999', dash: '0.8 1.5' },
  perforation:{ stroke: '#555555', dash: '4 2' },
  print:      { stroke: '#5c3b9c', dash: '' }
};

// ---------------- Zustand ----------------
const state = {
  erstellt: new Date().toISOString(),
  template: 'bluete',
  params: defaultParams('bluete'),
  material: { staerke_mm: 0.3, grammatur: 220 },
  userLines: [],          // {typ, punkte:[[x,y],[x,y]]}
  editor: PfsEditor.createDocument(),
  history: PfsEditor.createHistory(100),
  selectedObject: null,
  images: [],             // {id, daten, x, y, breite, hoehe, ratio}
  projectSource: null,    // vollständige geladene PFS-Basis für Vorwärtskompatibilität
  t: 0.75,
  tool: 'select',
  selectedImage: null,
  view: { zoom: 3, panX: 20, panY: 20 }
};
let pattern = null;       // aktuelles Muster {width, height, els, teile}
let fold3d = null;        // 3D-Instanz (null, wenn Three.js fehlt)
let pendingPoint = null;  // erster Klickpunkt des Linien-Werkzeugs
let editorDrag = null;

// ---------------- DOM-Kurzformen ----------------
const $ = (id) => document.getElementById(id);
const svgwrap = $('svgwrap');

// ============================================================
// 2D-Schnittmuster rendern
// ============================================================
function el(name, attrs = {}) {
  const e = document.createElementNS(SVGNS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
}

function renderPatternInto(svg, { fuerDruck = false } = {}) {
  const defs = el('defs');
  const hatch = el('pattern', { id: 'hatch', width: '2.4', height: '2.4',
    patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' });
  hatch.appendChild(el('rect', { width: '2.4', height: '2.4', fill: '#efe8d0' }));
  hatch.appendChild(el('line', { x1: 0, y1: 0, x2: 0, y2: 2.4, stroke: '#c4b478', 'stroke-width': 0.5 }));
  defs.appendChild(hatch);
  svg.appendChild(defs);

  const g = el('g', { id: 'viewport' });
  svg.appendChild(g);

  // Papierfläche
  g.appendChild(el('rect', { x: -4, y: -4, width: pattern.width + 8, height: pattern.height + 8,
    fill: '#ffffff', stroke: fuerDruck ? 'none' : '#888', 'stroke-width': 0.3 }));

  // Bilder zuerst (liegen unter den Linien)
  for (const img of state.images) {
    const im = el('image', { x: img.x, y: img.y, width: img.breite, height: img.hoehe,
      preserveAspectRatio: 'xMidYMid slice' });
    im.setAttributeNS('http://www.w3.org/1999/xlink', 'href', img.daten);
    im.setAttribute('href', img.daten);
    im.dataset.imgid = img.id;
    if (!fuerDruck) {
      im.style.cursor = 'move';
      if (state.selectedImage === img.id) {
        g.appendChild(el('rect', { x: img.x - 1, y: img.y - 1, width: img.breite + 2,
          height: img.hoehe + 2, fill: 'none', stroke: '#5b8ec5', 'stroke-width': 0.8,
          'stroke-dasharray': '2 2' }));
      }
    }
    g.appendChild(im);
  }

  // Muster-Elemente
  const drawEls = (els) => {
    for (const item of els) {
      if (item.kind === 'path') {
        const st = LINE_STYLE[item.typ] || LINE_STYLE.cut;
        const attrs = { d: item.d, fill: 'none', stroke: st.stroke, 'stroke-width': 0.4,
          'stroke-linecap': 'round', 'data-linetype': item.typ };
        if (st.dash) attrs['stroke-dasharray'] = st.dash;
        g.appendChild(el('path', attrs));
      } else if (item.kind === 'glue') {
        g.appendChild(el('path', { d: item.d, fill: 'url(#hatch)', stroke: '#b7a86f', 'stroke-width': 0.3 }));
      } else if (item.kind === 'text') {
        const t = el('text', { x: item.x, y: item.y, 'font-size': item.size,
          'font-family': 'sans-serif', fill: '#444' });
        t.textContent = item.text;
        g.appendChild(t);
      }
    }
  };
  drawEls(pattern.els);
  drawEls(state.userLines.map(l => ({ kind: 'path', typ: l.typ,
    d: 'M ' + l.punkte.map(p => `${p[0]} ${p[1]}`).join(' L ') })));

  // Frei gezeichnete Editor-Objekte (Formen und Klebelaschen).
  for (const object of state.editor.objects) {
    const context = editorVisualContext(object);
    if (object.type === 'glueTab') {
      const fill = el('path', { d: object.d, fill: 'url(#hatch)', stroke: 'none',
        transform: context.svgTransform, 'data-editor-id': object.id });
      const cut = el('path', { d: object.cutD || object.d, fill: 'none', stroke: LINE_STYLE.cut.stroke,
        'stroke-width': 0.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        'data-editor-id': object.id, 'data-linetype': 'cut', transform: context.svgTransform });
      const fold = el('path', { d: object.foldD || '', fill: 'none', stroke: LINE_STYLE.score.stroke,
        'stroke-width': 0.45, 'stroke-dasharray': LINE_STYLE.score.dash,
        'data-editor-id': object.id, 'data-linetype': 'score', transform: context.svgTransform });
      if (!fuerDruck) { fill.classList.add('editor-object'); cut.classList.add('editor-object'); fold.classList.add('editor-object'); }
      g.appendChild(fill); g.appendChild(cut); g.appendChild(fold);
      continue;
    }
    const st = LINE_STYLE[object.lineType] || LINE_STYLE.cut;
    const attrs = { d: object.d, stroke: st.stroke, 'stroke-width': 0.5,
      'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'data-editor-id': object.id,
      'data-linetype': object.lineType, transform: context.svgTransform };
    if (st.dash) attrs['stroke-dasharray'] = st.dash;
    attrs.fill = object.lineType === 'print' ? 'rgba(92,59,156,0.12)' : 'none';
    const path = el('path', attrs);
    if (!fuerDruck) path.classList.add('editor-object');
    g.appendChild(path);
  }
  if (!fuerDruck) drawSelection(g);

  // Kontrollquadrat 50 mm (Maßhaltigkeit beim Druck prüfen)
  const kq = el('g');
  const ky = pattern.height + 6;
  kq.appendChild(el('rect', { x: 0, y: ky, width: 50, height: 8, fill: 'none',
    stroke: '#777', 'stroke-width': 0.3 }));
  const kt = el('text', { x: 2, y: ky + 5.5, 'font-size': 3.2, 'font-family': 'sans-serif', fill: '#777' });
  kt.textContent = 'Kontrollstrecke: exakt 50 mm breit? (Druck ohne Skalierung!)';
  kq.appendChild(kt);
  g.appendChild(kq);

  return g;
}

function editorVisualContext(object) {
  const parent = object.type === 'glueTab' ? state.editor.objects.find(item => item.id === object.parentId) : null;
  const source = parent || object;
  const b = PfsEditor.objectBounds(source);
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  const t = source.transform || { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1 };
  return { source, svgTransform: `translate(${t.x} ${t.y}) translate(${cx} ${cy}) rotate(${t.rotation}) scale(${t.scaleX} ${t.scaleY}) translate(${-cx} ${-cy})` };
}

function editorVisualBounds(object) {
  const context = editorVisualContext(object);
  if (context.source === object) return PfsEditor.transformedBounds(object);
  const points = object.points.map(p => PfsEditor.transformPoint(p, context.source));
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}

function drawSelection(g) {
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!object) return;
  const b = editorVisualBounds(object);
  g.appendChild(el('rect', { x: b.x - 1, y: b.y - 1, width: b.width + 2, height: b.height + 2,
    class: 'selection-box', 'data-selection': 'box' }));
  if (object.type === 'glueTab') return;
  g.appendChild(el('rect', { x: b.x + b.width - 2, y: b.y + b.height - 2, width: 4, height: 4,
    class: 'selection-handle', 'data-selection': 'scale' }));
  g.appendChild(el('line', { x1: b.x + b.width / 2, y1: b.y - 1, x2: b.x + b.width / 2,
    y2: b.y - 8, stroke: '#168cff', 'stroke-width': 0.5 }));
  g.appendChild(el('circle', { cx: b.x + b.width / 2, cy: b.y - 9, r: 2.2,
    class: 'rotation-handle', 'data-selection': 'rotate' }));
}

function render2D() {
  svgwrap.innerHTML = '';
  const svg = el('svg', {});
  const vp = renderPatternInto(svg);
  const { zoom, panX, panY } = state.view;
  vp.setAttribute('transform', `translate(${panX} ${panY}) scale(${zoom})`);
  svgwrap.appendChild(svg);
  bindImageDrag(svg);
  bindEditorObjects(svg);
  drawPendingPreview(svg);
}

// Bildschirm-Pixel → Muster-Millimeter
function toMM(evt) {
  const r = svgwrap.getBoundingClientRect();
  return [
    (evt.clientX - r.left - state.view.panX) / state.view.zoom,
    (evt.clientY - r.top - state.view.panY) / state.view.zoom
  ];
}

// ---------------- Zoom & Pan (Konzept 4.4) ----------------
svgwrap.addEventListener('wheel', (e) => {
  e.preventDefault();                       // nur hier – Panels scrollen normal
  const r = svgwrap.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  const z2 = Math.min(20, Math.max(0.4, state.view.zoom * factor));
  state.view.panX = mx - (mx - state.view.panX) * (z2 / state.view.zoom);
  state.view.panY = my - (my - state.view.panY) * (z2 / state.view.zoom);
  state.view.zoom = z2;
  render2D();
}, { passive: false });

let panDrag = null;
let imgDrag = null;
const shapeTools = ['rectangle', 'ellipse', 'star', 'heart', 'polygon', 'bezier'];
const lineTools = ['cut', 'mountain', 'valley'];

svgwrap.addEventListener('pointerdown', (e) => {
  if (imgDrag || editorDrag) return;
  if (lineTools.includes(state.tool)) { handleLineClick(e); return; }
  if (shapeTools.includes(state.tool)) {
    const start = PfsEditor.snapPoint(toMM(e));
    editorDrag = { mode: 'draw', start, points: [start], pointerId: e.pointerId };
    svgwrap.setPointerCapture(e.pointerId);
    return;
  }
  if (state.tool === 'glue') {
    addGlueTabAt(toMM(e));
    return;
  }
  if (state.tool !== 'select') return;
  state.selectedObject = null;
  updateEditorPanel();
  panDrag = { x: e.clientX, y: e.clientY, panX: state.view.panX, panY: state.view.panY };
  svgwrap.setPointerCapture(e.pointerId);
});

svgwrap.addEventListener('pointermove', (e) => {
  if (imgDrag) {
    const [mx, my] = toMM(e);
    const img = state.images.find(i => i.id === imgDrag.id);
    if (img) { img.x = mx - imgDrag.dx; img.y = my - imgDrag.dy; render2D(); }
    return;
  }
  if (editorDrag) {
    const current = PfsEditor.snapPoint(toMM(e));
    if (editorDrag.mode === 'draw') {
      editorDrag.current = current;
      if (state.tool === 'bezier' && (!editorDrag.points.length || Math.hypot(current[0] - editorDrag.points.at(-1)[0], current[1] - editorDrag.points.at(-1)[1]) >= 1)) {
        editorDrag.points.push(current);
      }
    } else {
      previewObjectTransform(current);
    }
    return;
  }
  if (panDrag) {
    state.view.panX = panDrag.panX + (e.clientX - panDrag.x);
    state.view.panY = panDrag.panY + (e.clientY - panDrag.y);
    render2D();
  } else if (pendingPoint) {
    render2D();
    const svg = svgwrap.querySelector('svg');
    const [mx, my] = toMM(e);
    previewLine(svg, pendingPoint, [mx, my]);
  }
});

window.addEventListener('pointerup', (e) => {
  if (editorDrag) finishEditorDrag(PfsEditor.snapPoint(toMM(e)));
  if (imgDrag) finishImageDrag();
  panDrag = null;
  imgDrag = null;
});
window.addEventListener('pointercancel', cancelEditorDrag);

function cancelEditorDrag() {
  if (editorDrag?.before) {
    const index = state.editor.objects.findIndex(item => item.id === editorDrag.before.id);
    if (index >= 0) state.editor.objects[index] = JSON.parse(JSON.stringify(editorDrag.before));
  }
  editorDrag = null;
  render2D();
}

function bindImageDrag(svg) {
  svg.querySelectorAll('image').forEach(im => {
    im.addEventListener('pointerdown', (e) => {
      if (state.tool !== 'select') return;
      e.stopPropagation();
      const id = im.dataset.imgid;
      const beforeSelection = state.selectedImage;
      const beforeImages = JSON.parse(JSON.stringify(state.images));
      state.selectedImage = id;
      const img = state.images.find(i => i.id === id);
      const [mx, my] = toMM(e);
      imgDrag = { id, dx: mx - img.x, dy: my - img.y, beforeImages, beforeSelection };
      updateImagePanel();
      render2D();
    });
  });
}

function bindEditorObjects(svg) {
  svg.querySelectorAll('[data-editor-id]').forEach(path => {
    path.addEventListener('pointerdown', e => {
      if (state.tool !== 'select') return;
      e.stopPropagation();
      const object = state.editor.objects.find(item => item.id === path.dataset.editorId);
      if (!object) return;
      state.selectedObject = object.id;
      if (object.type === 'glueTab') { updateEditorPanel(); render2D(); return; }
      const start = PfsEditor.snapPoint(toMM(e));
      editorDrag = { mode: 'move', start, before: JSON.parse(JSON.stringify(object)) };
      svgwrap.setPointerCapture(e.pointerId);
      updateEditorPanel();
      render2D();
    });
  });
  const selected = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!selected || selected.type === 'glueTab') return;
  const startHandle = (selector, mode) => {
    const handle = svg.querySelector(selector);
    handle?.addEventListener('pointerdown', e => {
      e.stopPropagation();
      editorDrag = { mode, start: PfsEditor.snapPoint(toMM(e)), before: JSON.parse(JSON.stringify(selected)) };
      svgwrap.setPointerCapture(e.pointerId);
    });
  };
  startHandle('[data-selection=scale]', 'scale');
  startHandle('[data-selection=rotate]', 'rotate');
}

function executeEditor(command) {
  PfsEditor.execute(state.history, state.editor, command);
  updateHistoryButtons();
  render2D();
}

function imageStateCommand(beforeImages, afterImages, beforeSelection, afterSelection) {
  const before = JSON.parse(JSON.stringify(beforeImages));
  const after = JSON.parse(JSON.stringify(afterImages));
  const apply = (images, selection) => {
    state.images = JSON.parse(JSON.stringify(images));
    state.selectedImage = selection;
    updateImagePanel();
  };
  return {
    do() { apply(after, afterSelection); },
    undo() { apply(before, beforeSelection); }
  };
}

function finishImageDrag() {
  const drag = imgDrag;
  const after = JSON.parse(JSON.stringify(state.images));
  if (JSON.stringify(after) === JSON.stringify(drag.beforeImages)) return;
  state.images = JSON.parse(JSON.stringify(drag.beforeImages));
  executeEditor(imageStateCommand(drag.beforeImages, after, drag.beforeSelection, state.selectedImage));
}

function updateHistoryButtons() {
  $('btn-undo').disabled = state.history.undo.length === 0;
  $('btn-redo').disabled = state.history.redo.length === 0;
}

function createShapeFromDrag(start, end, points) {
  const x = Math.min(start[0], end[0]), y = Math.min(start[1], end[1]);
  const width = Math.max(1, Math.abs(end[0] - start[0]));
  const height = Math.max(1, Math.abs(end[1] - start[1]));
  const cx = x + width / 2, cy = y + height / 2;
  const lineType = $('editor-linetype').value;
  if (state.tool === 'rectangle') return PfsEditor.createRectangle(x, y, width, height, lineType);
  if (state.tool === 'ellipse') return PfsEditor.createEllipse(x, y, width, height, lineType);
  if (state.tool === 'star') return PfsEditor.createStar(cx, cy, Math.min(width, height) / 2, Math.min(width, height) / 4.5, 5, lineType);
  if (state.tool === 'heart') return PfsEditor.createHeart(cx, cy, width, height, lineType);
  if (state.tool === 'polygon') return PfsEditor.createPolygon(cx, cy, Math.min(width, height) / 2, 6, lineType);
  if (state.tool === 'bezier') {
    const collected = points && points.length >= 4 ? points : [start,
      [start[0] + width / 3, start[1]], [end[0] - width / 3, end[1]], end];
    const bezierPoints = [collected[0], collected[Math.floor(collected.length / 3)],
      collected[Math.floor(collected.length * 2 / 3)], collected[collected.length - 1]];
    return PfsEditor.createBezier(bezierPoints, lineType);
  }
  return null;
}

function previewObjectTransform(current) {
  const index = state.editor.objects.findIndex(item => item.id === state.selectedObject);
  if (index < 0) return;
  const before = editorDrag.before;
  let after = before;
  if (editorDrag.mode === 'move') {
    after = PfsEditor.transformObject(before, { dx: current[0] - editorDrag.start[0], dy: current[1] - editorDrag.start[1] });
  } else if (editorDrag.mode === 'scale') {
    const b = PfsEditor.transformedBounds(before);
    let targetWidth = Math.max(0.5, PfsEditor.snap(current[0] - b.x));
    let targetHeight = Math.max(0.5, PfsEditor.snap(current[1] - b.y));
    const local = PfsEditor.objectBounds(before);
    const angle = before.transform.rotation * Math.PI / 180;
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    const a = c * local.width, crossX = s * local.height;
    const crossY = s * local.width, d = c * local.height;
    const determinant = a * d - crossX * crossY;
    let scaleX, scaleY;
    if (Math.abs(determinant) > 1e-6) {
      scaleX = (targetWidth * d - crossX * targetHeight) / determinant;
      scaleY = (a * targetHeight - targetWidth * crossY) / determinant;
    }
    if (!Number.isFinite(scaleX) || !Number.isFinite(scaleY) || scaleX < 0.1 || scaleY < 0.1) {
      // Bei 45° sind Breite und Höhe der gedrehten AABB gekoppelt. Dann
      // einheitlich auf das nächste gemeinsame Rastermaß skalieren.
      const target = Math.max(0.5, PfsEditor.snap((targetWidth + targetHeight) / 2));
      const factor = target / Math.max(0.1, (b.width + b.height) / 2);
      scaleX = before.transform.scaleX * factor;
      scaleY = before.transform.scaleY * factor;
    }
    after = PfsEditor.transformObject(before, { scaleX, scaleY });
  } else if (editorDrag.mode === 'rotate') {
    const b = PfsEditor.transformedBounds(before);
    const angle = Math.atan2(current[1] - (b.y + b.height / 2), current[0] - (b.x + b.width / 2)) * 180 / Math.PI + 90;
    after = PfsEditor.transformObject(before, { rotation: Math.round(angle) });
  }
  state.editor.objects[index] = after;
  updateEditorPanel();
  render2D();
}

function finishEditorDrag(end) {
  const drag = editorDrag;
  editorDrag = null;
  if (drag.mode === 'draw') {
    const object = createShapeFromDrag(drag.start, end, drag.points);
    if (object) {
      state.selectedObject = object.id;
      executeEditor(PfsEditor.addObjectCommand(object));
      updateEditorPanel();
    }
    return;
  }
  const after = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!after || PfsEditor.stableStringify(after) === PfsEditor.stableStringify(drag.before)) return;
  const index = state.editor.objects.findIndex(item => item.id === after.id);
  state.editor.objects[index] = JSON.parse(JSON.stringify(drag.before));
  executeEditor(PfsEditor.replaceObjectCommand(drag.before, after));
}

function addGlueTabAt(position) {
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!object || object.type === 'glueTab' || !object.points?.length) {
    alert('Bitte zuerst eine Form auswählen, dann die gewünschte Kante anklicken.');
    return;
  }
  const localPosition = PfsEditor.inverseTransformPoint(position, object);
  let edgeIndex = 0, best = Infinity;
  for (let i = 0; i < object.points.length; i++) {
    const a = object.points[i], b = object.points[(i + 1) % object.points.length];
    const vx = b[0] - a[0], vy = b[1] - a[1];
    const u = Math.max(0, Math.min(1, ((localPosition[0] - a[0]) * vx + (localPosition[1] - a[1]) * vy) / (vx * vx + vy * vy || 1)));
    const distance = Math.hypot(localPosition[0] - (a[0] + u * vx), localPosition[1] - (a[1] + u * vy));
    if (distance < best) { best = distance; edgeIndex = i; }
  }
  try {
    const tab = PfsEditor.createGlueTab(object, edgeIndex, { width: +$('glue-width').value,
      inset: +$('glue-inset').value, angle: +$('glue-angle').value });
    state.selectedObject = tab.id;
    executeEditor(PfsEditor.addObjectCommand(tab));
    updateEditorPanel();
  } catch (error) { alert('Klebelasche konnte nicht erzeugt werden: ' + error.message); }
}

function updateEditorPanel() {
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  $('editor-eigenschaften').hidden = !object;
  if (!object) return;
  $('editor-auswahl-name').textContent = `Auswahl: ${object.type}`;
  if (object.type !== 'glueTab') $('editor-linetype').value = object.lineType;
  $('editor-rotation').value = object.transform.rotation;
  $('editor-scale-x').value = object.transform.scaleX;
  $('editor-scale-y').value = object.transform.scaleY;
  const transformDisabled = object.type === 'glueTab';
  $('editor-rotation').disabled = transformDisabled;
  $('editor-scale-x').disabled = transformDisabled;
  $('editor-scale-y').disabled = transformDisabled;
  if (object.type === 'glueTab') {
    $('glue-width').value = object.params.width;
    $('glue-inset').value = object.params.inset;
    $('glue-angle').value = object.params.angle;
  }
}

// ---------------- Linien-Werkzeug ----------------
function handleLineClick(e) {
  const p = toMM(e).map(v => Math.round(v * 2) / 2);   // auf 0,5 mm einrasten
  if (!pendingPoint) {
    pendingPoint = p;
  } else {
    const line = PfsEditor.createPolyline([pendingPoint, p], state.tool);
    pendingPoint = null;
    state.selectedObject = line.id;
    executeEditor(PfsEditor.addObjectCommand(line));
    updateEditorPanel();
  }
}
function previewLine(svg, p1, p2) {
  const vp = svg.querySelector('#viewport');
  const st = LINE_STYLE[state.tool] || LINE_STYLE.cut;
  const l = el('line', { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1],
    stroke: st.stroke, 'stroke-width': 0.5, 'stroke-dasharray': st.dash || '', opacity: 0.7 });
  vp.appendChild(l);
}
function drawPendingPreview(svg) {
  if (!pendingPoint) return;
  const vp = svg.querySelector('#viewport');
  vp.appendChild(el('circle', { cx: pendingPoint[0], cy: pendingPoint[1], r: 1,
    fill: '#5b8ec5' }));
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { pendingPoint = null; cancelEditorDrag(); }
  const target = e.target;
  const isEditing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement || target?.isContentEditable;
  if (isEditing) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    PfsEditor.undo(state.history, state.editor);
    state.selectedObject = null;
    updateHistoryButtons(); updateEditorPanel(); render2D();
  }
  if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
    e.preventDefault();
    PfsEditor.redo(state.history, state.editor);
    state.selectedObject = null;
    updateHistoryButtons(); updateEditorPanel(); render2D();
  }
});

// ============================================================
// Rechte Spalte: Parameter, Material, Werkzeuge, Bild
// ============================================================
function buildParamPanel() {
  const panel = $('param-panel');
  panel.innerHTML = '';
  for (const def of TEMPLATES[state.template].params) {
    const row = document.createElement('div');
    row.className = 'prow';
    const kopf = document.createElement('div');
    kopf.className = 'pkopf';
    const wert = document.createElement('span');
    wert.className = 'pwert';
    wert.textContent = `${state.params[def.key]} ${def.unit}`;
    kopf.innerHTML = `<span>${def.label}</span>`;
    kopf.appendChild(wert);
    const input = document.createElement('input');
    input.type = 'range';
    input.min = def.min; input.max = def.max; input.step = def.step;
    input.value = state.params[def.key];
    input.addEventListener('input', () => {
      state.params[def.key] = parseFloat(input.value);
      wert.textContent = `${input.value} ${def.unit}`;
      rebuild();
    });
    row.appendChild(kopf);
    row.appendChild(input);
    panel.appendChild(row);
  }
}

function buildTemplateList() {
  const list = $('template-list');
  list.innerHTML = '';
  for (const [id, t] of Object.entries(TEMPLATES)) {
    const b = document.createElement('button');
    b.innerHTML = `<span class="tname">${t.name}</span><span class="tdesc">${t.desc}</span>`;
    if (id === state.template) b.classList.add('aktiv');
    b.addEventListener('click', () => {
      state.template = id;
      state.projectSource = null;
      state.erstellt = new Date().toISOString();
      state.params = defaultParams(id);
      state.userLines = [];
      state.editor = PfsEditor.createDocument();
      state.history = PfsEditor.createHistory(100);
      state.selectedObject = null;
      pendingPoint = null;
      updateHistoryButtons(); updateEditorPanel();
      buildTemplateList();
      buildParamPanel();
      rebuild(true);
    });
    list.appendChild(b);
  }
}

function updateAnleitung() {
  const ol = $('anleitung');
  ol.innerHTML = '';
  for (const s of TEMPLATES[state.template].anleitung(state.params)) {
    const li = document.createElement('li');
    li.textContent = s;
    ol.appendChild(li);
  }
}

function updateStatus() {
  const flaeche = (pattern.width * pattern.height / 100).toFixed(0); // cm²
  const passtA4 = (pattern.width <= 200 && pattern.height <= 287) ||
                  (pattern.width <= 287 && pattern.height <= 200);   // Hoch- ODER Querformat
  $('statusbar').innerHTML =
    `Muster: ${pattern.width.toFixed(0)} × ${pattern.height.toFixed(0)} mm · ` +
    `Teile: ${pattern.teile} · Fläche: ≈ ${flaeche} cm² · ` +
    `Material: ${state.material.grammatur} g/m², ${state.material.staerke_mm} mm` +
    (passtA4 ? ' · passt auf DIN A4'
             : ' · <span class="warn">⚠ größer als DIN A4 – beim Druck ggf. A3 wählen oder Parameter verkleinern</span>');
}

function updateImagePanel() {
  const box = $('bild-eigenschaften');
  const img = state.images.find(i => i.id === state.selectedImage);
  box.hidden = !img;
  if (img) {
    $('bild-breite').value = img.breite;
    $('bild-breite-wert').textContent = Math.round(img.breite);
  }
}

// ============================================================
// Alles neu aufbauen (nach Parameter-/Vorlagenwechsel)
// ============================================================
function rebuild(fitView = false) {
  pattern = TEMPLATES[state.template].pattern(state.params, state.material);
  if (fitView) {
    const r = svgwrap.getBoundingClientRect();
    const z = Math.min((r.width - 40) / pattern.width, (r.height - 40) / pattern.height);
    state.view.zoom = Math.max(0.4, Math.min(8, z));
    state.view.panX = 20; state.view.panY = 20;
  }
  render2D();
  updateAnleitung();
  updateStatus();
  fold3d?.build(state.template, state.params);
}

// ============================================================
// Öffnungs-Regler
// ============================================================
const slider = $('slider-t');
function setT(t, updateSlider = true) {
  state.t = Math.min(1, Math.max(0, t));
  if (updateSlider) slider.value = Math.round(state.t * 100);
  $('t-anzeige').innerHTML = `${Math.round(state.t * 100)}&nbsp;%`;
  fold3d?.setT(state.t);
}
slider.addEventListener('input', () => setT(slider.value / 100, false));
$('btn-zu').addEventListener('click', () => setT(0));
$('btn-auf').addEventListener('click', () => setT(1));
let anim = null;
$('btn-play').addEventListener('click', () => {
  if (anim) { cancelAnimationFrame(anim); anim = null; return; }
  const t0 = performance.now(), dauer = 2600, von = state.t;
  const schritt = (now) => {
    const x = ((now - t0) / dauer + von) % 2;
    setT(x <= 1 ? x : 2 - x);                 // hin und zurück
    anim = requestAnimationFrame(schritt);
  };
  anim = requestAnimationFrame(schritt);
});

// ============================================================
// Werkzeuge & Bild
// ============================================================
document.querySelectorAll('.toolbtn').forEach(b => {
  b.addEventListener('click', () => {
    document.querySelectorAll('.toolbtn').forEach(x => x.classList.remove('aktiv'));
    b.classList.add('aktiv');
    state.tool = b.dataset.tool;
    if (lineTools.includes(state.tool)) $('editor-linetype').value = state.tool;
    pendingPoint = null;
    svgwrap.style.cursor = state.tool === 'select' ? 'grab' : 'crosshair';
    render2D();
  });
});
document.querySelector('.toolbtn[data-tool=select]').classList.add('aktiv');
$('btn-linien-leeren').addEventListener('click', () => {
  const before = PfsEditor.serializeDocument(state.editor);
  const after = PfsEditor.createDocument();
  const oldUserLines = JSON.parse(JSON.stringify(state.userLines));
  const documentCommand = PfsEditor.replaceDocumentCommand(before, after);
  const command = {
    do(document) { documentCommand.do(document); state.userLines = []; },
    undo(document) { documentCommand.undo(document); state.userLines = JSON.parse(JSON.stringify(oldUserLines)); }
  };
  state.selectedObject = null;
  pendingPoint = null;
  executeEditor(command);
  updateEditorPanel();
});
$('btn-undo').addEventListener('click', () => {
  PfsEditor.undo(state.history, state.editor); state.selectedObject = null;
  updateHistoryButtons(); updateEditorPanel(); render2D();
});
$('btn-redo').addEventListener('click', () => {
  PfsEditor.redo(state.history, state.editor); state.selectedObject = null;
  updateHistoryButtons(); updateEditorPanel(); render2D();
});
$('btn-editor-loeschen').addEventListener('click', () => {
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!object) return;
  const before = PfsEditor.serializeDocument(state.editor);
  const after = PfsEditor.serializeDocument(state.editor);
  after.objects = after.objects.filter(item => item.id !== object.id && item.parentId !== object.id);
  state.selectedObject = null;
  executeEditor(PfsEditor.replaceDocumentCommand(before, after));
  updateEditorPanel();
});
function applyEditorFields() {
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!object) return;
  const after = PfsEditor.transformObject(object, { rotation: +$('editor-rotation').value || 0,
    scaleX: Math.max(0.1, +$('editor-scale-x').value || 1), scaleY: Math.max(0.1, +$('editor-scale-y').value || 1) });
  executeEditor(PfsEditor.replaceObjectCommand(object, after));
}
['editor-rotation', 'editor-scale-x', 'editor-scale-y'].forEach(id => $(id).addEventListener('change', applyEditorFields));
$('editor-linetype').addEventListener('change', () => {
  if (state.tool !== 'select') return;
  const object = state.editor.objects.find(item => item.id === state.selectedObject);
  if (!object || object.type === 'glueTab') return;
  const after = JSON.parse(JSON.stringify(object));
  after.lineType = $('editor-linetype').value;
  executeEditor(PfsEditor.replaceObjectCommand(object, after));
});
function applyGlueFields() {
  const object = state.editor.objects.find(item => item.id === state.selectedObject && item.type === 'glueTab');
  if (!object) return;
  const parent = state.editor.objects.find(item => item.id === object.parentId);
  if (!parent) return;
  try {
    const after = PfsEditor.createGlueTab(parent, object.edgeIndex, { width: +$('glue-width').value,
      inset: +$('glue-inset').value, angle: +$('glue-angle').value });
    after.id = object.id;
    executeEditor(PfsEditor.replaceObjectCommand(object, after));
  } catch (error) { alert('Klebelasche konnte nicht geändert werden: ' + error.message); updateEditorPanel(); }
}
['glue-width', 'glue-inset', 'glue-angle'].forEach(id => $(id).addEventListener('change', applyGlueFields));

$('bild-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const probe = new Image();
    probe.onload = () => {
      const ratio = probe.naturalHeight / probe.naturalWidth;
      const id = 'img' + Date.now();
      const before = JSON.parse(JSON.stringify(state.images));
      const after = [...before, { id, daten: reader.result, x: 15, y: 15,
        breite: 60, hoehe: 60 * ratio, ratio }];
      executeEditor(imageStateCommand(before, after, state.selectedImage, id));
    };
    probe.src = reader.result;
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});
$('bild-breite').addEventListener('input', () => {
  const img = state.images.find(i => i.id === state.selectedImage);
  if (!img) return;
  const before = JSON.parse(JSON.stringify(state.images));
  const after = JSON.parse(JSON.stringify(state.images));
  const changed = after.find(i => i.id === state.selectedImage);
  changed.breite = parseFloat($('bild-breite').value);
  changed.hoehe = changed.breite * changed.ratio;
  $('bild-breite-wert').textContent = Math.round(changed.breite);
  executeEditor(imageStateCommand(before, after, state.selectedImage, state.selectedImage));
});
$('btn-bild-loeschen').addEventListener('click', () => {
  const before = JSON.parse(JSON.stringify(state.images));
  const after = before.filter(i => i.id !== state.selectedImage);
  executeEditor(imageStateCommand(before, after, state.selectedImage, null));
});

// Material
$('mat-staerke').addEventListener('input', (e) => {
  state.material.staerke_mm = parseFloat(e.target.value) || 0.3; updateStatus();
});
$('mat-gramm').addEventListener('input', (e) => {
  state.material.grammatur = parseFloat(e.target.value) || 220; updateStatus();
});

// ============================================================
// Speichern / Laden (.pfs – siehe docs/DATEIFORMAT.md)
// ============================================================
function download(name, inhalt, mime) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([inhalt], { type: mime }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function currentProjectData() {
  const source = state.projectSource ? JSON.parse(JSON.stringify(state.projectSource)) : {};
  const sourceImages = Array.isArray(source.bilder) ? source.bilder : [];
  return {
    ...source,
    format: 'pfs', version: 1,
    name: TEMPLATES[state.template].name,
    erstellt: state.erstellt || (state.erstellt = new Date().toISOString()),
    material: { ...(source.material || {}), ...state.material },
    vorlage: { ...(source.vorlage || {}), id: state.template,
      parameter: { ...(source.vorlage?.parameter || {}), ...state.params } },
    eigeneLinien: state.userLines,
    editor: PfsEditor.serializeDocument(state.editor),
    bilder: state.images.map(i => ({ ...(sourceImages.find(item => item.id === i.id) || {}),
      id: i.id, quelle: 'eingebettet', daten: i.daten,
      x: i.x, y: i.y, breite: i.breite, hoehe: i.hoehe })),
    ansicht: { ...(source.ansicht || {}), oeffnung: state.t }
  };
}

$('btn-speichern').addEventListener('click', () => {
  download('projekt.pfs.json', JSON.stringify(currentProjectData(), null, 2), 'application/json');
});

$('btn-laden').addEventListener('click', () => $('pfs-input').click());
$('pfs-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  file.text().then(txt => {
    try {
      const p = JSON.parse(txt);
      if (p.format !== 'pfs') throw new Error('kein .pfs');
      if (!TEMPLATES[p.vorlage?.id]) throw new Error('unbekannte Vorlage');
      if (p.material !== undefined && (!p.material || typeof p.material !== 'object' || Array.isArray(p.material))) {
        throw new Error('Materialdaten sind ungültig');
      }
      if (p.eigeneLinien !== undefined && !Array.isArray(p.eigeneLinien)) throw new Error('Eigene Linien sind ungültig');
      if (p.bilder !== undefined && !Array.isArray(p.bilder)) throw new Error('Bilddaten sind ungültig');
      const rawParams = p.vorlage.parameter ?? {};
      if (!rawParams || typeof rawParams !== 'object' || Array.isArray(rawParams)) throw new Error('Vorlagenparameter sind ungültig');
      const validatedParams = defaultParams(p.vorlage.id);
      for (const definition of TEMPLATES[p.vorlage.id].params) {
        if (!(definition.key in rawParams)) continue;
        const value = rawParams[definition.key];
        if (!Number.isFinite(value) || value < definition.min || value > definition.max) {
          throw new Error(`Vorlagenparameter ${definition.key} ist ungültig`);
        }
        validatedParams[definition.key] = value;
      }
      // Zuerst vollständig validieren und vorbereiten. Der aktive Zustand wird erst
      // danach atomar ersetzt, damit ein Ladefehler das offene Projekt nicht beschädigt.
      const loaded = {
        source: JSON.parse(JSON.stringify(p)),
        template: p.vorlage.id,
        erstellt: typeof p.erstellt === 'string' ? p.erstellt : new Date().toISOString(),
        params: validatedParams,
        material: { staerke_mm: 0.3, grammatur: 220, ...(p.material || {}) },
        userLines: Array.isArray(p.eigeneLinien) ? JSON.parse(JSON.stringify(p.eigeneLinien)) : [],
        editor: PfsEditor.deserializeDocument(p.editor),
        images: (Array.isArray(p.bilder) ? p.bilder : []).map(b => {
          if (!b || typeof b.id !== 'string' || !b.id || (b.quelle !== undefined && b.quelle !== 'eingebettet') ||
              typeof b.daten !== 'string' ||
              !/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/]+={0,2}$/i.test(b.daten) ||
              ![b.x, b.y, b.breite, b.hoehe].every(Number.isFinite) || b.breite <= 0 || b.hoehe <= 0) {
            throw new Error('Bilddaten sind ungültig');
          }
          return { id: b.id, daten: b.daten, x: b.x, y: b.y, breite: b.breite,
            hoehe: b.hoehe, ratio: b.hoehe / b.breite };
        }),
        t: p.ansicht?.oeffnung ?? 0.75
      };
      if (!Number.isFinite(loaded.material.staerke_mm) || loaded.material.staerke_mm < 0.05 || loaded.material.staerke_mm > 3 ||
          !Number.isFinite(loaded.material.grammatur) || loaded.material.grammatur < 60 || loaded.material.grammatur > 600 ||
          !Number.isFinite(loaded.t) || loaded.t < 0 || loaded.t > 1) {
        throw new Error('Material- oder Ansichtsdaten sind ungültig');
      }
      if (!loaded.userLines.every(line => line && LINE_STYLE[line.typ] && Array.isArray(line.punkte) && line.punkte.length >= 2 &&
          line.punkte.every(point => Array.isArray(point) && point.length >= 2 && point.every(Number.isFinite)))) {
        throw new Error('Eigene Linien sind ungültig');
      }
      state.template = loaded.template;
      state.projectSource = loaded.source;
      state.erstellt = loaded.erstellt;
      state.params = loaded.params;
      state.material = loaded.material;
      state.userLines = loaded.userLines;
      state.editor = loaded.editor;
      state.history = PfsEditor.createHistory(100);
      state.selectedObject = null;
      state.images = loaded.images;
      $('mat-staerke').value = state.material.staerke_mm;
      $('mat-gramm').value = state.material.grammatur;
      buildTemplateList(); buildParamPanel(); updateHistoryButtons(); updateEditorPanel(); rebuild(true);
      setT(loaded.t);
    } catch (err) {
      alert('Datei konnte nicht geladen werden: ' + err.message);
    }
  });
  e.target.value = '';
});

$('btn-neu').addEventListener('click', () => {
  state.projectSource = null;
  state.erstellt = new Date().toISOString();
  state.params = defaultParams(state.template);
  state.userLines = [];
  state.editor = PfsEditor.createDocument();
  state.history = PfsEditor.createHistory(100);
  state.selectedObject = null;
  state.images = [];
  state.selectedImage = null;
  buildParamPanel(); updateImagePanel(); updateHistoryButtons(); updateEditorPanel(); rebuild(true);
});

// ============================================================
// SVG-Export & Druck (1:1 in Millimetern)
// ============================================================
function patternAlsSvgString() {
  const svg = el('svg', {
    xmlns: SVGNS, 'xmlns:xlink': 'http://www.w3.org/1999/xlink',
    width: `${pattern.width}mm`, height: `${pattern.height + 16}mm`,
    viewBox: `-4 -4 ${pattern.width + 8} ${pattern.height + 16 + 8}`
  });
  renderPatternInto(svg, { fuerDruck: true });
  return new XMLSerializer().serializeToString(svg);
}

$('btn-svg').addEventListener('click', () => {
  download('schnittmuster.svg', patternAlsSvgString(), 'image/svg+xml');
});

$('btn-drucken').addEventListener('click', () => {
  const area = $('print-area');
  area.innerHTML = '';
  const blatt = document.createElement('div');
  blatt.className = 'blatt';
  blatt.innerHTML = patternAlsSvgString();
  area.appendChild(blatt);
  const anl = document.createElement('div');
  anl.className = 'anleitung-druck';
  const schritte = TEMPLATES[state.template].anleitung(state.params)
    .map(s => `<li>${s}</li>`).join('');
  anl.innerHTML = `<h1>${TEMPLATES[state.template].name} – Anleitung</h1>
    <p>Material: ${state.material.grammatur} g/m², Stärke ${state.material.staerke_mm} mm ·
    Teile: ${pattern.teile} · Muster: ${pattern.width.toFixed(0)} × ${pattern.height.toFixed(0)} mm</p>
    <p><strong>Wichtig:</strong> ohne Skalierung drucken („tatsächliche Größe“) und die
    50-mm-Kontrollstrecke nachmessen!</p>
    <ol>${schritte}</ol>
    <p>Legende: durchgezogen = schneiden · rot strichpunktiert = Bergfalte (nach vorne) ·
    blau gestrichelt = Talfalte (nach hinten) · schraffiert = Klebelasche.</p>`;
  area.appendChild(anl);
  window.print();
});

// ============================================================
// Start
// ============================================================
buildTemplateList();
buildParamPanel();
rebuild(true);
setT(0.75);

// 3D-Vorschau starten – fällt bei fehlendem Internet sauber zurück (B-001):
// wenn das Three.js-CDN nicht erreichbar ist, fehlt das globale THREE.
try {
  if (typeof THREE === 'undefined' || typeof Fold3D === 'undefined') {
    throw new Error('Three.js nicht geladen (kein Internet?)');
  }
  fold3d = new Fold3D($('three-container'));
  fold3d.build(state.template, state.params);
  fold3d.setT(state.t);
} catch (err) {
  console.warn('3D-Vorschau nicht verfügbar:', err);
  $('three-fallback').hidden = false;
}
