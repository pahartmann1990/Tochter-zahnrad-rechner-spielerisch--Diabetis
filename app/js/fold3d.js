// ============================================================
// fold3d.js – 3D-Faltvorschau (Three.js)
// Jede Faltlinie ist ein Scharnier; der Öffnungs-Parameter t (0…1)
// treibt alle Scharniere an: t = 0 geschlossen, t = 1 offen.
// Klassisches Skript: nutzt das globale THREE (UMD) + THREE.OrbitControls.
// D2R kommt aus templates.js (gleicher globaler Geltungsbereich).
// ============================================================

const COL = {
  papier: 0xf2eee2, papier2: 0xe3ddc9, rosa: 0xe78fb3, rosa2: 0xd76a99,
  gruen: 0x7fae6a, kraft: 0xc9a06b, gelb: 0xf0c24b, blau: 0x6a9bd8
};

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color, side: THREE.DoubleSide, roughness: 0.85, metalness: 0.0, ...opts
  });
}

// kleine Nummern-Tafel (für die Montage-Reihenfolge)
function numberPlate(nr, sizeMm) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  g.strokeStyle = '#333'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#222'; g.font = 'bold 34px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(nr), 32, 34);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(sizeMm, sizeMm),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
  return m;
}

// ------------------------------------------------------------
// Vorlagen-Builder: bauen Meshes und liefern update(t) zurück
// ------------------------------------------------------------
const BUILDERS = {

  // ---- Pop-up-Karte (V-Faltung) --------------------------------
  // Kinematik: Basisscharnier = Mittelfalz. Das V-Element hängt an
  // beiden Kartenhälften; seine Mittelfalz-Richtung m liegt aus
  // Symmetriegründen in der Mittelebene. Geschlossene Formel:
  //   k = tan(β)·cos(θ/2),  m = (0, (1−k²)/(1+k²), 2k/(1+k²))
  vfold(root, p) {
    const B = p.breite, H = p.hoehe, beta = p.vwinkel * D2R;
    const L = p.elementlaenge, L2 = p.elementbreite;

    const gR = new THREE.Group(), gL = new THREE.Group();
    const half = new THREE.PlaneGeometry(B, H);
    const meshR = new THREE.Mesh(half, mat(COL.papier));
    meshR.position.set(B / 2, H / 2, 0);
    const meshL = new THREE.Mesh(half.clone(), mat(COL.papier2));
    meshL.position.set(-B / 2, H / 2, 0);
    gR.add(meshR); gL.add(meshL);
    root.add(gR, gL);

    // Element: 2 Vierecke, Eckpunkte werden pro Frame neu berechnet
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(12 * 3);           // 4 Dreiecke
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const elem = new THREE.Mesh(geo, mat(COL.rosa));
    root.add(elem);

    const y0 = H * 0.38;
    const setTri = (i, a, b, c) => {
      pos.set(a, i * 9); pos.set(b, i * 9 + 3); pos.set(c, i * 9 + 6);
    };

    return function update(t) {
      const theta = Math.max(0.05, t * Math.PI);
      const th2 = theta / 2;
      gR.rotation.y = th2 - Math.PI / 2;
      gL.rotation.y = Math.PI / 2 - th2;
      const dR = [Math.sin(th2), 0, Math.cos(th2)];
      const uR = [Math.sin(beta) * dR[0], Math.cos(beta), Math.sin(beta) * dR[2]];
      const uL = [-uR[0], uR[1], uR[2]];
      const k = Math.tan(beta) * Math.cos(th2);
      const mv = [0, (1 - k * k) / (1 + k * k), 2 * k / (1 + k * k)];
      const P0 = [0, y0, 0];
      const A = (v, s, w, s2) => [P0[0] + v[0] * s + (w ? w[0] * s2 : 0),
                                  P0[1] + v[1] * s + (w ? w[1] * s2 : 0),
                                  P0[2] + v[2] * s + (w ? w[2] * s2 : 0)];
      const R1 = A(uR, L), R2 = A(uR, L, mv, L2), M2 = A(mv, L2);
      const L1 = A(uL, L), Lb = A(uL, L, mv, L2);
      setTri(0, P0, R1, R2); setTri(1, P0, R2, M2);
      setTri(2, P0, M2, Lb); setTri(3, P0, Lb, L1);
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    };
  },

  // ---- Blüte / Schultüte (Ringraster) --------------------------
  bluete(root, p) {
    const n = p.blattanzahl, L = p.blattlaenge, r = p.ringradius;
    const w = Math.min(p.blattbreite, 2 * r * Math.sin(Math.PI / n) * 0.98);
    const maxAng = p.oeffnungswinkel * D2R;

    // Ring (Kranz-Basis)
    const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.5, r, 48), mat(COL.gruen));
    ring.rotation.x = -Math.PI / 2;
    root.add(ring);
    // Blütenmitte
    const mitte = new THREE.Mesh(new THREE.CircleGeometry(r * 0.45, 32), mat(COL.gelb));
    mitte.rotation.x = -Math.PI / 2; mitte.position.y = 0.4;
    root.add(mitte);
    // Kegel (Schultüte)
    if (p.kegelhoehe > 0) {
      const kegel = new THREE.Mesh(
        new THREE.CylinderGeometry(r, 1.5, p.kegelhoehe, 48, 1, true), mat(COL.kraft));
      kegel.position.y = -p.kegelhoehe / 2;
      root.add(kegel);
    }
    // Blütenblätter: Scharnier = Tangente am Ringrand
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.quadraticCurveTo(-w * 0.85, L * 0.55, 0, L);
    shape.quadraticCurveTo(w * 0.85, L * 0.55, w / 2, 0);
    shape.closePath();
    const petalGeo = new THREE.ShapeGeometry(shape, 12);
    petalGeo.rotateX(Math.PI / 2);          // Blatt liegt flach, zeigt nach +z (lokal)

    const pivots = [];
    for (let i = 0; i < n; i++) {
      const alpha = (i * 2 * Math.PI) / n;
      const pivot = new THREE.Group();
      pivot.position.set(r * Math.cos(alpha), 0, r * Math.sin(alpha));
      pivot.rotation.y = Math.PI / 2 - alpha;   // lokales +z zeigt nach außen
      const inner = new THREE.Group();
      const petal = new THREE.Mesh(petalGeo, mat(i % 2 ? COL.rosa : COL.rosa2));
      inner.add(petal);
      pivot.add(inner);
      root.add(pivot);
      pivots.push(inner);
    }

    return function update(t) {
      // Blätter öffnen sich leicht versetzt – wirkt natürlicher
      pivots.forEach((inner, i) => {
        const versatz = (i % 2) * 0.08;
        const tt = Math.min(1, Math.max(0, t * (1 + versatz) - versatz));
        inner.rotation.x = -(1 - tt) * maxAng;   // hochklappen = geschlossen
      });
    };
  },

  // ---- Schichtkarte: Explosionsansicht --------------------------
  schichtkarte(root, p) {
    const n = p.ebenen, W = p.breite, H = p.hoehe;
    const layers = [];
    for (let i = 0; i < n; i++) {
      const shape = new THREE.Shape();
      shape.moveTo(-W / 2, -H / 2); shape.lineTo(W / 2, -H / 2);
      shape.lineTo(W / 2, H / 2); shape.lineTo(-W / 2, H / 2); shape.closePath();
      if (i < n - 1) {
        const shrink = p.rahmen + (i * (Math.min(W, H) / 2 - p.rahmen - 6)) / Math.max(1, n - 1) * 0.7;
        const aw = W / 2 - shrink, ah = H / 2 - shrink;
        if (aw > 4 && ah > 4) {
          const hole = new THREE.Path();
          hole.moveTo(-aw, -ah); hole.lineTo(aw, -ah);
          hole.lineTo(aw, ah); hole.lineTo(-aw, ah); hole.closePath();
          shape.holes.push(hole);
        }
      }
      const color = new THREE.Color().setHSL(0.55 + 0.35 * (i / Math.max(1, n - 1)), 0.35, 0.72);
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat(color.getHex()));
      const nr = numberPlate(i + 1, Math.min(14, W * 0.14));
      nr.position.set(-W / 2 + 10, H / 2 - 10, 0.3);
      mesh.add(nr);
      root.add(mesh);
      layers.push(mesh);
    }
    return function update(t) {
      const gap = p.abstand + t * 24;    // t=0: echter Klebeabstand, t=1: Explosion
      layers.forEach((m, i) => { m.position.z = -i * gap; });
    };
  },

  // ---- Würfel-Box: Abwicklung faltet sich zum Würfel ------------
  wuerfel(root, p) {
    const a = p.kante;
    const face = (color) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(a, a), mat(color));
      m.position.set(a / 2, a / 2, 0);
      return m;
    };
    const wrap = new THREE.Group();
    wrap.position.set(-a / 2, -a / 2, a / 2);   // Würfelmitte ≈ Ursprung
    root.add(wrap);

    const F = face(COL.papier); wrap.add(F);
    const gR = new THREE.Group(); gR.position.set(a, 0, 0);
    const R = face(COL.papier2); gR.add(R); wrap.add(gR);
    const gB = new THREE.Group(); gB.position.set(a, 0, 0);
    const Bf = face(COL.blau); gB.add(Bf); gR.add(gB);
    const gL = new THREE.Group();
    const Lf = face(COL.papier2); Lf.position.set(-a / 2, a / 2, 0); gL.add(Lf); wrap.add(gL);
    const gU = new THREE.Group(); gU.position.set(0, a, 0);
    const U = face(COL.gruen); gU.add(U); wrap.add(gU);
    const gD = new THREE.Group();
    const D = face(COL.gelb); D.position.set(a / 2, -a / 2, 0); gD.add(D); wrap.add(gD);

    return function update(t) {
      const phi = (1 - t) * Math.PI / 2;   // offen = flach, geschlossen = Würfel
      gR.rotation.y = phi;
      gB.rotation.y = phi;
      gL.rotation.y = -phi;
      gU.rotation.x = -phi;
      gD.rotation.x = phi;
    };
  }
};

// ------------------------------------------------------------
// Fold3D: Szene, Kamera, Licht, Render-Schleife
// ------------------------------------------------------------
class Fold3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x2a2e35);
    this.camera = new THREE.PerspectiveCamera(42, 1, 1, 5000);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    container.appendChild(this.renderer.domElement);

    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.65));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(120, 220, 160);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbcd4ff, 0.5);
    fill.position.set(-140, -60, -120);
    this.scene.add(fill);

    this.root = new THREE.Group();
    this.scene.add(this.root);
    this.updater = null;
    this.t = 0.75;

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(container);
    this.resize();

    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  resize() {
    const w = this.container.clientWidth || 300;
    const h = this.container.clientHeight || 200;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  build(templateId, params) {
    // alte Szene aufräumen
    while (this.root.children.length) {
      const c = this.root.children.pop();
      c.traverse?.(o => { o.geometry?.dispose(); });
      this.root.remove(c);
    }
    this.updater = BUILDERS[templateId]?.(this.root, params) || null;
    this.setT(this.t);
    this.fitCamera();
  }

  setT(t) {
    this.t = t;
    this.updater?.(t);
  }

  fitCamera() {
    const box = new THREE.Box3().setFromObject(this.root);
    if (box.isEmpty()) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length() || 100;
    const d = size * 1.05;
    this.camera.position.set(center.x + d * 0.7, center.y + d * 0.55, center.z + d * 0.8);
    this.camera.near = Math.max(0.1, d / 100);
    this.camera.far = d * 30;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(center);
    this.controls.update();
  }
}
