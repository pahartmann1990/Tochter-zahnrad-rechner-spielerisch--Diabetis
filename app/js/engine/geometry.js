// ============================================================
// engine/geometry.js – reine Geometrie-Funktionen (WP-01)
// Keine DOM-Zugriffe! Läuft im Browser (klassisches Skript)
// UND in Node (module.exports) – dieselben Funktionen treiben
// die UI, die Tests und später den MCP-Server an.
// ============================================================

const EngineGeometry = (function () {
  const D2R = Math.PI / 180;

  // Kegel-Abwicklung: Radius + Höhe → Mantellinie + Sektorwinkel (Grad).
  // Grundlage der Schultüten-Vorlage (Konzept M3).
  function kegelAbwicklung(radius, hoehe) {
    const mantellinie = Math.hypot(hoehe, radius);
    const sektorwinkelDeg = (2 * Math.PI * radius) / mantellinie / D2R;
    return { mantellinie, sektorwinkelDeg };
  }

  // V-Faltung: Richtung der Element-Mittelfalz in der Symmetrieebene.
  // beta = Winkel der Klebefalze zur Karten-Mittelfalz (rad),
  // theta = Öffnungswinkel der Karte (rad, 0 = zu, PI = flach offen).
  // Herleitung siehe fold3d.js; geschlossene Formel:
  //   k = tan(beta)·cos(theta/2) → m = (0, (1−k²)/(1+k²), 2k/(1+k²))
  function vfoldMittelfalz(betaRad, thetaRad) {
    const k = Math.tan(betaRad) * Math.cos(thetaRad / 2);
    return { y: (1 - k * k) / (1 + k * k), z: (2 * k) / (1 + k * k) };
  }

  // Ringraster: maximale Blattbreite, damit sich benachbarte
  // Blattbasen am Ring nicht überschneiden (2 % Sicherheitsabstand).
  function maxBlattbreite(ringRadius, blattanzahl) {
    return 2 * ringRadius * Math.sin(Math.PI / blattanzahl) * 0.98;
  }

  // Steckverbindung: Schlitzbreite = Materialstärke + Toleranz (Konzept 5.3).
  function schlitzbreite(materialStaerkeMm, toleranzMm = 0.1) {
    return materialStaerkeMm + toleranzMm;
  }

  return { D2R, kegelAbwicklung, vfoldMittelfalz, maxBlattbreite, schlitzbreite };
})();

if (typeof module !== 'undefined') module.exports = EngineGeometry;
