// ============================================================
// engine/patterns.js – parametrische Vorlagen: 2D-Schnittmuster + Anleitung
// Alle Maße in Millimetern. Koordinaten: x nach rechts, y nach unten.
// Reine Funktionen ohne DOM – laufen im Browser (klassisches Skript)
// UND in Node (module.exports). Sie stehen später auch hinter den
// MCP-Tools (siehe docs/MCP-SCHNITTSTELLE.md).
// ============================================================

// In Node die Geometrie-Engine laden; im Browser kommt sie als
// globales EngineGeometry aus engine/geometry.js (Ladereihenfolge!).
const EG = (typeof module !== 'undefined' && typeof EngineGeometry === 'undefined')
  ? require('./geometry.js')
  : EngineGeometry;

const D2R = Math.PI / 180;

function pol(cx, cy, r, deg) {
  return [cx + r * Math.cos(deg * D2R), cy + r * Math.sin(deg * D2R)];
}
function f(n) { return Math.round(n * 100) / 100; }
function pt(p) { return `${f(p[0])} ${f(p[1])}`; }

function line(typ, p1, p2) {
  return { kind: 'path', typ, d: `M ${pt(p1)} L ${pt(p2)}` };
}
function polyline(typ, points, closed = false) {
  let d = `M ${pt(points[0])}`;
  for (let i = 1; i < points.length; i++) d += ` L ${pt(points[i])}`;
  if (closed) d += ' Z';
  return { kind: 'path', typ, d };
}
function rect(typ, x, y, w, h) {
  return polyline(typ, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], true);
}
function circle(typ, cx, cy, r) {
  return { kind: 'path', typ,
    d: `M ${f(cx - r)} ${f(cy)} A ${f(r)} ${f(r)} 0 1 0 ${f(cx + r)} ${f(cy)} A ${f(r)} ${f(r)} 0 1 0 ${f(cx - r)} ${f(cy)} Z` };
}
function glue(points) {  // Klebelasche: geschlossenes Polygon, schraffiert
  let d = `M ${pt(points[0])}`;
  for (let i = 1; i < points.length; i++) d += ` L ${pt(points[i])}`;
  return { kind: 'glue', d: d + ' Z' };
}
function text(x, y, s, size = 6) {
  return { kind: 'text', x: f(x), y: f(y), text: s, size };
}
// Klebelasche als Trapez an einer Kante p1→p2, Breite w, Einzug e an den Enden
function tab(p1, p2, w, e = 3) {
  const dx = p2[0] - p1[0], dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;         // entlang der Kante
  const nx = -uy, ny = ux;                    // Normale (links der Kante)
  const q1 = [p1[0] + ux * e + nx * w, p1[1] + uy * e + ny * w];
  const q2 = [p2[0] - ux * e + nx * w, p2[1] - uy * e + ny * w];
  return {
    glue: glue([p1, q1, q2, p2]),
    cut: polyline('cut', [p1, q1, q2, p2]),
    fold: line('valley', p1, p2)
  };
}

// ============================================================
// Vorlage 1: V-Faltung-Pop-up-Karte
// ============================================================
const vfold = {
  name: 'Pop-up-Karte (V-Faltung)',
  desc: 'Klappkarte – beim Öffnen richtet sich ein Element auf',
  params: [
    { key: 'breite',        label: 'Kartenbreite je Hälfte', min: 60, max: 160, step: 1,  def: 105, unit: 'mm' },
    { key: 'hoehe',         label: 'Kartenhöhe',             min: 80, max: 220, step: 1,  def: 148, unit: 'mm' },
    { key: 'vwinkel',       label: 'V-Winkel (zur Mittelfalz)', min: 25, max: 75, step: 1, def: 55, unit: '°' },
    { key: 'elementlaenge', label: 'Element-Länge',          min: 20, max: 100, step: 1,  def: 55,  unit: 'mm' },
    { key: 'elementbreite', label: 'Element-Breite',         min: 15, max: 80,  step: 1,  def: 40,  unit: 'mm' }
  ],
  pattern(p) {
    const B = p.breite, H = p.hoehe, beta = p.vwinkel * D2R;
    const L = p.elementlaenge, L2 = p.elementbreite, w = 8;
    const els = [];
    // --- Teil 1: die Karte ---
    els.push(rect('cut', 0, 0, 2 * B, H));
    els.push(line('valley', [B, 0], [B, H]));
    // Positionierhilfe: wohin das Element geklebt wird
    const P0 = [B, H * 0.62];
    const mR = [B + L * Math.sin(beta), H * 0.62 - L * Math.cos(beta)];
    const mL = [B - L * Math.sin(beta), H * 0.62 - L * Math.cos(beta)];
    els.push(line('score', P0, mR));
    els.push(line('score', P0, mL));
    els.push(text(6, 8, 'Teil 1 – Karte', 5));
    els.push(text(B + 3, H * 0.62 + 6, 'Element hier ankleben (graue Linien)', 3.2));
    // --- Teil 2: das Pop-up-Element (2 Parallelogramme + Klebelaschen) ---
    const ox = 2 * B + 18;
    const eW = L * Math.sin(beta) + w + 4;         // halbe Breite inkl. Lasche
    const eH = L2 + L * Math.cos(beta);
    const Q0 = [ox + eW, 10 + eH];                 // unterer Mittelpunkt
    const uR = [Math.sin(beta), -Math.cos(beta)];  // Klebefalz rechts
    const uL = [-Math.sin(beta), -Math.cos(beta)];
    const m  = [0, -1];                            // Mittelfalz
    const q = (o, a, sa, b, sb) => [o[0] + a[0] * sa + (b ? b[0] * sb : 0),
                                    o[1] + a[1] * sa + (b ? b[1] * sb : 0)];
    const R1 = q(Q0, uR, L), R2 = q(Q0, uR, L, m, L2), M2 = q(Q0, m, L2);
    const L1 = q(Q0, uL, L), Lb2 = q(Q0, uL, L, m, L2);
    const nR = [Math.cos(beta), Math.sin(beta)];   // Laschen-Normale rechts (nach außen)
    const nL = [-Math.cos(beta), Math.sin(beta)];
    const TR1 = q(Q0, nR, w), TR2 = q(R1, nR, w);
    const TL1 = q(Q0, nL, w), TL2 = q(L1, nL, w);
    // Umriss (Schnitt): Lasche links – Panel links – oben – Panel rechts – Lasche rechts
    els.push(polyline('cut', [TL1, TL2, L1, Lb2, M2, R2, R1, TR2, TR1], true));
    els.push(glue([Q0, TR1, TR2, R1]));
    els.push(glue([Q0, TL1, TL2, L1]));
    els.push(line('valley', Q0, R1));              // Falz Panel↔Lasche rechts
    els.push(line('valley', Q0, L1));              // Falz Panel↔Lasche links
    els.push(line('mountain', Q0, M2));            // Mittelfalz des Elements
    els.push(text(ox, 8, 'Teil 2 – Pop-up-Element', 5));
    return { width: 2 * B + 18 + 2 * eW + 6, height: Math.max(H, eH + 20) + 4, els, teile: 2 };
  },
  anleitung(p) {
    return [
      'Beide Teile ausschneiden (alle durchgezogenen schwarzen Linien).',
      'Teil 1 (Karte): Mittelfalz nach hinten falten (blaue Talfalte).',
      'Teil 2 (Element): Mittelfalz nach vorne falten (rote Bergfalte), die beiden Klebelaschen nach hinten (blau).',
      'Karte auf 90° öffnen. Element mit gefaltetem Mittelfalz auf die grauen Positionslinien legen – die Spitze zeigt zur Mittelfalz der Karte.',
      'Erst die rechte Lasche ankleben, trocknen lassen, dann die linke Lasche.',
      'Karte vorsichtig schließen und kräftig falzen. Beim Öffnen richtet sich das Element auf.',
      `Tipp: Motiv (Blume, Herz, Foto) auf das Element kleben – max. ca. ${Math.round(p.breite * 0.8)} mm breit, sonst schaut es aus der geschlossenen Karte heraus.`
    ];
  }
};

// ============================================================
// Vorlage 2: Blüte / Schultüten-Blüte (Ringraster)
// ============================================================
const bluete = {
  name: 'Blüte / Schultüte (Ringraster)',
  desc: 'Blätter entfalten sich über eine Blüte – mit Kegel-Abwicklung',
  params: [
    { key: 'blattanzahl',    label: 'Anzahl Blütenblätter', min: 3,  max: 16,  step: 1, def: 8,   unit: '' },
    { key: 'blattlaenge',    label: 'Blattlänge',           min: 25, max: 120, step: 1, def: 60,  unit: 'mm' },
    { key: 'blattbreite',    label: 'Blattbreite',          min: 10, max: 60,  step: 1, def: 28,  unit: 'mm' },
    { key: 'ringradius',     label: 'Ring-Radius',          min: 15, max: 80,  step: 1, def: 35,  unit: 'mm' },
    { key: 'kegelhoehe',     label: 'Kegel-/Tütenhöhe (0 = ohne)', min: 0, max: 400, step: 5, def: 120, unit: 'mm' },
    { key: 'oeffnungswinkel',label: 'Schließwinkel der Blätter', min: 30, max: 110, step: 1, def: 80, unit: '°' }
  ],
  pattern(p) {
    const n = p.blattanzahl, L = p.blattlaenge, r = p.ringradius;
    const w = Math.min(p.blattbreite, EG.maxBlattbreite(r, n));
    const els = [];
    const m = 8, R = r + L;
    const C = [m + R, m + R + 8];
    // --- Teil 1: Blütenkranz ---
    els.push(text(m, 6, `Teil 1 – Blütenkranz (${n} Blätter)`, 5));
    const dHalf = Math.asin(w / 2 / r) / D2R;   // halber Blatt-Basiswinkel in Grad
    const step = 360 / n;
    for (let i = 0; i < n; i++) {
      const a = i * step - 90;
      const BL = pol(C[0], C[1], r, a - dHalf);
      const BR = pol(C[0], C[1], r, a + dHalf);
      const tip = pol(C[0], C[1], r + L, a);
      const c1 = pol(C[0], C[1], r + L * 0.55, a - dHalf * 1.9);
      const c2 = pol(C[0], C[1], r + L * 0.55, a + dHalf * 1.9);
      // Blattkontur (Schnitt)
      els.push({ kind: 'path', typ: 'cut',
        d: `M ${pt(BL)} Q ${pt(c1)} ${pt(tip)} Q ${pt(c2)} ${pt(BR)}` });
      // Falzlinie an der Blattbasis (Bergfalte = Blatt klappt nach oben)
      els.push({ kind: 'path', typ: 'mountain',
        d: `M ${pt(BL)} A ${f(r)} ${f(r)} 0 0 1 ${pt(BR)}` });
      // Schnittbogen zwischen den Blättern (am Ring entlang)
      const NL = pol(C[0], C[1], r, a + step - dHalf);
      els.push({ kind: 'path', typ: 'cut',
        d: `M ${pt(BR)} A ${f(r)} ${f(r)} 0 0 1 ${pt(NL)}` });
    }
    els.push(circle('cut', C[0], C[1], 5));       // Loch für Zugband
    els.push(circle('score', C[0], C[1], r * 0.55));
    els.push(text(C[0] - 22, C[1] + r * 0.55 + 6, 'Loch: Zugband (optional)', 3.2));
    let width = m + 2 * R + m, height = m + 2 * R + 16;
    let teile = 1;
    // --- Teil 2: Kegel (Schultüte) als Kreissektor-Abwicklung ---
    if (p.kegelhoehe > 0) {
      teile = 2;
      const hK = p.kegelhoehe;
      const abw = EG.kegelAbwicklung(r, hK);
      const s = abw.mantellinie;
      const omega = abw.sektorwinkelDeg;
      const om2 = Math.min(omega / 2, 170);
      const xExt = omega >= 180 ? s : s * Math.sin(om2 * D2R);
      const C2 = [width + 12 + xExt + 14, m + 14];
      const a1 = 90 - om2, a2 = 90 + om2;
      const p1 = pol(C2[0], C2[1], s, a1), p2 = pol(C2[0], C2[1], s, a2);
      const largeArc = omega > 180 ? 1 : 0;
      els.push({ kind: 'path', typ: 'cut',
        d: `M ${pt(C2)} L ${pt(p1)} A ${f(s)} ${f(s)} 0 ${largeArc} 1 ${pt(p2)} Z` });
      const t = tab(C2, p2, 10, 2);               // Klebelasche an einer Sektorkante
      els.push(t.glue, t.cut, t.fold);
      els.push(circle('cut', C2[0], C2[1], 2.5)); // kleines Loch an der Spitze (Band-Knoten)
      els.push(text(width + 12, 6, `Teil 2 – Tüten-Kegel (Sektor ${Math.round(omega)}°)`, 5));
      els.push(text(C2[0] - 30, C2[1] + s + 7, `Mantellinie ${Math.round(s)} mm`, 3.2));
      width = C2[0] + xExt + 14;
      height = Math.max(height, C2[1] + s + 12);
    }
    return { width, height, els, teile };
  },
  anleitung(p) {
    const steps = [
      'Blütenkranz (Teil 1) ausschneiden: erst außen grob, dann die Blattkonturen exakt.',
      'Alle roten Bogenlinien an den Blattbasen falzen (Falzbein/stumpfes Messer) und die Blätter nach oben falten – geschlossen bilden sie eine Knospe.',
      'Mittelloch ausstanzen (Lochzange oder Cutter).'
    ];
    if (p.kegelhoehe > 0) {
      steps.push(
        'Tüten-Kegel (Teil 2) ausschneiden, an der blauen Linie die Klebelasche nach innen falten.',
        'Sektor zum Kegel rollen und die Lasche innen verkleben. Kurz trocknen lassen.',
        'Blütenkranz mittig auf die Kegelöffnung kleben (Blätter zeigen nach oben/innen).',
        'Optional: Zugband durch Mittelloch und Kegelspitze fädeln – am Band ziehen öffnet die Blüte.'
      );
    } else {
      steps.push('Ohne Kegel: Blüte direkt auf Karte oder Geschenk kleben.');
    }
    steps.push(`Öffnen: die ${p.blattanzahl} Blätter nacheinander sanft nach außen entfalten (Vorschau: Öffnungs-Regler).`);
    return steps;
  }
};

// ============================================================
// Vorlage 3: Schichtkarte (Shadowbox, 3D-Ebenen)
// ============================================================
const schichtkarte = {
  name: 'Schichtkarte (3D-Ebenen)',
  desc: 'Mehrere Ebenen übereinander – Tiefeneffekt wie eine Shadowbox',
  params: [
    { key: 'ebenen',  label: 'Anzahl Ebenen',      min: 2,  max: 8,   step: 1, def: 4,   unit: '' },
    { key: 'breite',  label: 'Breite',             min: 60, max: 200, step: 1, def: 120, unit: 'mm' },
    { key: 'hoehe',   label: 'Höhe',               min: 60, max: 200, step: 1, def: 90,  unit: 'mm' },
    { key: 'rahmen',  label: 'Rahmenbreite vorn',  min: 6,  max: 40,  step: 1, def: 14,  unit: 'mm' },
    { key: 'abstand', label: 'Abstand je Ebene',   min: 2,  max: 12,  step: 0.5, def: 5, unit: 'mm' }
  ],
  pattern(p) {
    const n = p.ebenen, W = p.breite, H = p.hoehe, g = 8;
    const els = [];
    const cols = Math.max(1, Math.floor(280 / (W + g)));
    for (let i = 0; i < n; i++) {
      const col = i % cols, row = Math.floor(i / cols);
      const x = 6 + col * (W + g), y = 12 + row * (H + g + 8);
      els.push(rect('cut', x, y, W, H));
      if (i < n - 1) {
        // Ausschnitt: wird nach hinten kleiner → Tiefenwirkung
        const shrink = p.rahmen + (i * (Math.min(W, H) / 2 - p.rahmen - 6)) / Math.max(1, n - 1) * 0.7;
        const aw = W - 2 * shrink, ah = H - 2 * shrink;
        if (aw > 8 && ah > 8) els.push(rect('cut', x + shrink, y + shrink, aw, ah));
        els.push(text(x + 2, y + H + 5, `Ebene ${i + 1} (${i === 0 ? 'ganz vorne' : 'Mitte'}) – Motiv um den Ausschnitt kleben`, 3.2));
      } else {
        els.push(text(x + 2, y + H + 5, `Ebene ${n} (Rückwand) – Hintergrund-Motiv aufkleben`, 3.2));
      }
      els.push(text(x + 3, y + 7, String(i + 1), 6));
    }
    // Abstandshalter: Zickzack-Streifen
    const rows = Math.ceil(n / cols);
    const sy = 12 + rows * (H + g + 8) + 4;
    const segs = 6, seg = Math.max(6, p.abstand + 3), sw = 15;
    els.push(text(6, sy - 2, `Teil A – Abstandshalter (4× schneiden, Zickzack falten, Höhe ≈ ${p.abstand} mm)`, 3.5));
    for (let k = 0; k < 4; k++) {
      const x = 6 + k * (segs * seg + 10), y = sy + 2;
      els.push(rect('cut', x, y, segs * seg, sw));
      for (let sgi = 1; sgi < segs; sgi++) {
        els.push(line(sgi % 2 ? 'mountain' : 'valley', [x + sgi * seg, y], [x + sgi * seg, y + sw]));
      }
    }
    return { width: Math.max(6 + cols * (W + g), 6 + 4 * (segs * seg + 10)) + 4,
             height: sy + sw + 12, els, teile: n + 4 };
  },
  anleitung(p) {
    return [
      `Alle ${p.ebenen} Ebenen ausschneiden – auch die inneren Ausschnitte (Cutter + Schneidematte).`,
      'Motive aufkleben: Ebene 1 = Vordergrund … letzte Ebene = Hintergrundbild.',
      'Die 4 Abstandshalter-Streifen an den Falzlinien im Zickzack falten (abwechselnd rot/blau).',
      `Zusammenbau von hinten nach vorne: Rückwand hinlegen, in jede Ecke einen Abstandshalter kleben (Höhe ≈ ${p.abstand} mm), nächste Ebene auflegen und ankleben.`,
      'So weiterschichten bis Ebene 1 – Nummern beachten (stehen auf jedem Teil).',
      'Vorschau: der Öffnungs-Regler zieht die Ebenen auseinander (Explosionsansicht) – so sieht man die Reihenfolge.'
    ];
  }
};

// ============================================================
// Vorlage 4: Würfel-Box (Abwicklung mit Klebelaschen)
// ============================================================
const wuerfel = {
  name: 'Würfel-Box (Abwicklung)',
  desc: 'Kreuz-Abwicklung mit Klebelaschen – Grundform für 3D-Modelle',
  params: [
    { key: 'kante',   label: 'Kantenlänge',   min: 20, max: 120, step: 1, def: 50, unit: 'mm' },
    { key: 'lasche',  label: 'Laschenbreite', min: 4,  max: 15,  step: 1, def: 8,  unit: 'mm' }
  ],
  pattern(p) {
    const a = p.kante, w = p.lasche;
    const els = [];
    const ox = 6 + w, oy = 12 + w;
    const P = (gx, gy) => [ox + gx * a, oy + gy * a];
    // Umriss des Kreuzes (Schnitt) – Zellen: L(0,1) F(1,1) R(2,1) B(3,1) U(1,0) D(1,2)
    els.push(polyline('cut', [
      P(1, 0), P(2, 0), P(2, 1), P(4, 1), P(4, 2), P(2, 2), P(2, 3), P(1, 3), P(1, 2), P(0, 2), P(0, 1), P(1, 1)
    ], true));
    // Faltlinien zwischen den Flächen
    els.push(line('mountain', P(1, 1), P(1, 2)));   // L|F
    els.push(line('mountain', P(2, 1), P(2, 2)));   // F|R
    els.push(line('mountain', P(3, 1), P(3, 2)));   // R|B
    els.push(line('mountain', P(1, 1), P(2, 1)));   // U|F
    els.push(line('mountain', P(1, 2), P(2, 2)));   // F|D
    // 7 Klebelaschen (klassische Anordnung), nummeriert
    const tabs = [
      [P(1, 0), P(1, 1)], [P(2, 0), P(1, 0)], [P(2, 1), P(2, 0)],      // um U
      [P(1, 3), P(1, 2)], [P(2, 3), P(1, 3)], [P(2, 2), P(2, 3)],      // um D
      [P(4, 1), P(4, 2)]                                               // B außen
    ];
    tabs.forEach((tp, i) => {
      const t = tab(tp[0], tp[1], w, 3);
      els.push(t.glue, t.cut, t.fold);
      const mx = (tp[0][0] + tp[1][0]) / 2, my = (tp[0][1] + tp[1][1]) / 2;
      const nx = -(tp[1][1] - tp[0][1]), ny = (tp[1][0] - tp[0][0]);
      const nl = Math.hypot(nx, ny) || 1;
      els.push(text(mx + nx / nl * (w / 2) - 1.5, my + ny / nl * (w / 2) + 1.5, String(i + 1), 3.5));
    });
    const names = [['F', 1.5, 1.5], ['R', 2.5, 1.5], ['B', 3.5, 1.5], ['L', 0.5, 1.5], ['U', 1.5, 0.5], ['D', 1.5, 2.5]];
    names.forEach(([s, gx, gy]) => els.push(text(ox + gx * a - 2, oy + gy * a + 2, s, 5)));
    els.push(text(6, 7, `Würfel ${a} × ${a} × ${a} mm`, 5));
    return { width: ox + 4 * a + w + 6, height: oy + 3 * a + w + 8, els, teile: 1 };
  },
  anleitung(p) {
    return [
      'Abwicklung inklusive aller Klebelaschen ausschneiden.',
      'Alle roten Linien falzen und nach hinten falten, alle blauen Laschenfalze ebenfalls.',
      'Zuerst den Ring schließen: Fläche B über Lasche 7 an Fläche L kleben.',
      'Deckel U schließen: Laschen 1–3 nacheinander innen ankleben.',
      'Boden D schließen: Laschen 4–6 – die letzte Lasche mit einem durch die Öffnung geführten Finger andrücken.',
      'Vorschau: Öffnungs-Regler auf „Offen" = flache Abwicklung, „Geschlossen" = fertiger Würfel.'
    ];
  }
};

const TEMPLATES = { vfold, bluete, schichtkarte, wuerfel };

function defaultParams(id) {
  const out = {};
  for (const p of TEMPLATES[id].params) out[p.key] = p.def;
  return out;
}

if (typeof module !== 'undefined') module.exports = { TEMPLATES, defaultParams };
