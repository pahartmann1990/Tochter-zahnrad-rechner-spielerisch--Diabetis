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
  perforation:{ stroke: '#555555', dash: '4 2' }
};

// ---------------- Zustand ----------------
const state = {
  template: 'bluete',
  params: defaultParams('bluete'),
  material: { staerke_mm: 0.3, grammatur: 220 },
  userLines: [],          // {typ, punkte:[[x,y],[x,y]]}
  images: [],             // {id, daten, x, y, breite, hoehe, ratio}
  t: 0.75,
  tool: 'select',
  selectedImage: null,
  view: { zoom: 3, panX: 20, panY: 20 }
};
let pattern = null;       // aktuelles Muster {width, height, els, teile}
let fold3d = null;        // 3D-Instanz (null, wenn Three.js fehlt)
let pendingPoint = null;  // erster Klickpunkt des Linien-Werkzeugs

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

function render2D() {
  svgwrap.innerHTML = '';
  const svg = el('svg', {});
  const vp = renderPatternInto(svg);
  const { zoom, panX, panY } = state.view;
  vp.setAttribute('transform', `translate(${panX} ${panY}) scale(${zoom})`);
  svgwrap.appendChild(svg);
  bindImageDrag(svg);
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
svgwrap.addEventListener('pointerdown', (e) => {
  if (imgDrag) return;
  if (state.tool !== 'select') { handleLineClick(e); return; }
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
window.addEventListener('pointerup', () => { panDrag = null; imgDrag = null; });

function bindImageDrag(svg) {
  svg.querySelectorAll('image').forEach(im => {
    im.addEventListener('pointerdown', (e) => {
      if (state.tool !== 'select') return;
      e.stopPropagation();
      const id = im.dataset.imgid;
      state.selectedImage = id;
      const img = state.images.find(i => i.id === id);
      const [mx, my] = toMM(e);
      imgDrag = { id, dx: mx - img.x, dy: my - img.y };
      updateImagePanel();
      render2D();
    });
  });
}

// ---------------- Linien-Werkzeug ----------------
function handleLineClick(e) {
  const p = toMM(e).map(v => Math.round(v * 2) / 2);   // auf 0,5 mm einrasten
  if (!pendingPoint) {
    pendingPoint = p;
  } else {
    state.userLines.push({ typ: state.tool, punkte: [pendingPoint, p] });
    pendingPoint = null;
    render2D();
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
  if (e.key === 'Escape') { pendingPoint = null; render2D(); }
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
      state.params = defaultParams(id);
      state.userLines = [];
      pendingPoint = null;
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
    pendingPoint = null;
    svgwrap.style.cursor = state.tool === 'select' ? 'grab' : 'crosshair';
  });
});
document.querySelector('.toolbtn[data-tool=select]').classList.add('aktiv');
$('btn-linien-leeren').addEventListener('click', () => {
  state.userLines = []; pendingPoint = null; render2D();
});

$('bild-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const probe = new Image();
    probe.onload = () => {
      const ratio = probe.naturalHeight / probe.naturalWidth;
      const id = 'img' + Date.now();
      state.images.push({ id, daten: reader.result, x: 15, y: 15,
        breite: 60, hoehe: 60 * ratio, ratio });
      state.selectedImage = id;
      updateImagePanel();
      render2D();
    };
    probe.src = reader.result;
  };
  reader.readAsDataURL(file);
  e.target.value = '';
});
$('bild-breite').addEventListener('input', () => {
  const img = state.images.find(i => i.id === state.selectedImage);
  if (!img) return;
  img.breite = parseFloat($('bild-breite').value);
  img.hoehe = img.breite * img.ratio;
  $('bild-breite-wert').textContent = Math.round(img.breite);
  render2D();
});
$('btn-bild-loeschen').addEventListener('click', () => {
  state.images = state.images.filter(i => i.id !== state.selectedImage);
  state.selectedImage = null;
  updateImagePanel();
  render2D();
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

$('btn-speichern').addEventListener('click', () => {
  const projekt = {
    format: 'pfs', version: 1,
    name: TEMPLATES[state.template].name,
    erstellt: new Date().toISOString(),
    material: { ...state.material },
    vorlage: { id: state.template, parameter: { ...state.params } },
    eigeneLinien: state.userLines,
    bilder: state.images.map(i => ({ id: i.id, quelle: 'eingebettet', daten: i.daten,
      x: i.x, y: i.y, breite: i.breite, hoehe: i.hoehe })),
    ansicht: { oeffnung: state.t }
  };
  download('projekt.pfs.json', JSON.stringify(projekt, null, 2), 'application/json');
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
      state.template = p.vorlage.id;
      state.params = { ...defaultParams(p.vorlage.id), ...(p.vorlage.parameter || {}) };
      state.material = { staerke_mm: 0.3, grammatur: 220, ...(p.material || {}) };
      state.userLines = p.eigeneLinien || [];
      state.images = (p.bilder || []).map(b => ({ id: b.id, daten: b.daten,
        x: b.x, y: b.y, breite: b.breite, hoehe: b.hoehe, ratio: b.hoehe / b.breite }));
      $('mat-staerke').value = state.material.staerke_mm;
      $('mat-gramm').value = state.material.grammatur;
      buildTemplateList(); buildParamPanel(); rebuild(true);
      setT(p.ansicht?.oeffnung ?? 0.75);
    } catch (err) {
      alert('Datei konnte nicht geladen werden: ' + err.message);
    }
  });
  e.target.value = '';
});

$('btn-neu').addEventListener('click', () => {
  state.params = defaultParams(state.template);
  state.userLines = [];
  state.images = [];
  state.selectedImage = null;
  buildParamPanel(); updateImagePanel(); rebuild(true);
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
