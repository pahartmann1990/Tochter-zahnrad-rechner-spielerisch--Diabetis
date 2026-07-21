# ARBEITSPAKETE – der Bauplan zum fertigen Programm (v1.0)

> Geschrieben vom Orchestrator (Claude) für den Implementierer (Codex/GPT).
> Jedes Paket hat Ziel, Umfang und **Abnahmekriterien** – ein Paket ist erst fertig,
> wenn alle Kriterien erfüllt und in `docs/AUFGABEN.md` als getestet (✔️) eingetragen sind.
> Reihenfolge einhalten; Abhängigkeiten stehen dabei.

## Was „fertig" heißt (Definition of Done für v1.0)

Das Programm ist fertig, wenn ein Nutzer ohne Handbuch:

- [ ] eine Pop-up-Karte, Schultüten-Blüte, Schichtkarte, Box, ein Mandala und ein
      3D-Modell (importiert oder parametrisch) entwerfen kann,
- [ ] jede Faltung in 3D als Scharnier-Animation (offen ↔ geschlossen) sieht,
- [ ] eigene Formen, Linien, Texte, Bilder und Klebelaschen hinzufügen kann (mit Undo/Redo),
- [ ] Mechanik-Bausteine anklippen kann, die ihre Faltlinien selbst erzeugen,
- [ ] ein maßhaltiges PDF (A4/A3, Poster-Splitting) mit nummerierter Klebeanleitung druckt,
- [ ] SVG/DXF für Plotter & Laser exportiert (Schneiden/Rillen getrennt),
- [ ] Projekte speichert/lädt (.pfs) mit Autosave,
- [ ] und eine KI über den MCP-Server dasselbe per Tool-Aufrufen kann –
      inklusive Screenshot-Kontrolle offen/geschlossen.

---

## WP-01 – Fundament: Engine-Extraktion + Testinfrastruktur ✅ ERLEDIGT (2026-07-21)
**Abhängig von:** – (zuerst!) · **deckt ab:** P1-10, P1-11 · **Codex startet bei WP-02**

Kernlogik aus `app/js/templates.js`/`fold3d.js` nach `app/js/engine/` verschieben
(geometry.js, kinematics.js, unfold.js, project.js). Reine Funktionen, kein DOM.
`tests/` anlegen: Node-Geometrietests + Playwright-Smoke-Test (aus T-001).

**Abnahme:**
- ✅ `node tests/geometrie.test.js` – 7 Tests (Kegelsektor r=35/h=120 → Ω≈100,8°,
  V-Faltungs-Formel offen/zu/Einheitsvektor, Ringraster, Schlitzbreite)
- ✅ `node tests/vorlagen.test.js` – 12 Tests (alle Muster-Generatoren in Node,
  Extremwerte, Teilezahlen, 7 Würfel-Laschen)
- ✅ `node tests/smoketest.js` – App verhält sich exakt wie vorher
- Struktur: `engine/geometry.js` (Faltmathematik) + `engine/patterns.js`
  (Muster-Generatoren); nur die THREE-Mesh-Erzeugung bleibt bewusst in `fold3d.js`.
  Neue Kernlogik immer nach diesem Vorbild in `engine/` anlegen.

## WP-02 – Editor-Ausbau: Undo/Redo, Auswahl, Formen, Klebelaschen ✅ ERLEDIGT (2026-07-21)
**Abhängig von:** WP-01 · **deckt ab:** P1-01…P1-04

Undo/Redo (Command-Stack, mind. 100 Schritte, Strg+Z/Y). Auswahl mit Griffen
(verschieben/drehen/skalieren), Raster-Fang 0,5 mm. Formen: Rechteck, Kreis, Stern,
Herz, Vieleck, Bezier-Freihand – jede Form wahlweise als Schnitt-/Falt-/Drucklinie.
Klebelaschen-Werkzeug: Kante anklicken → Lasche mit Breite/Einzug-Parametern.

**Abnahme:**
- 20 Aktionen ausführen, 20× Undo, 20× Redo → identischer Zustand (Test vergleicht .pfs-JSON).
- Stern auf Karte zeichnen, Lasche an Rechteckkante, speichern, laden → alles wieder da.

## WP-03 – Falt-Physik: Kollision, Materialstärke, Zug-Mechaniken
**Abhängig von:** WP-01 · **deckt ab:** P1-05, P1-06, P1-12, P1-13

Kollisionsprüfung bei t=0 (Element ragt aus Karte → Warnung mit mm-Angabe in Statusleiste).
Falz-Kompensation nach Papierstärke. Pull-Tab-Vorlage (Zuglasche bewegt Element linear)
und Zugband-Option für die Schultüten-Blüte (Band öffnet Blätter in der 3D-Vorschau).

**Abnahme:**
- V-Faltung mit Element-Länge 90 auf 105er-Karte → Warnung „ragt … mm über den Rand".
- Pull-Tab in 3D: Regler bewegt Lasche, Element folgt; 2D-Muster enthält Führungsschlitze.

## WP-04 – Druck & Anleitung: PDF, Poster-Splitting, Nesting
**Abhängig von:** WP-01 · **deckt ab:** P1-07, P1-08, P2-05

PDF-Export (echte mm, A4/A3, Kontrollquadrat je Seite). Große Muster automatisch auf
mehrere Seiten mit 10 mm Überlappung + Passmarken. Einfaches Nesting (Teile drehen/packen).
Anleitung-Generator: Schrittliste + 3D-Schrittbilder (Montage-Reihenfolge gerendert),
Teileliste mit Nummern, als PDF-Anhang.

**Abnahme:**
- 300-mm-Blüte → PDF hat ≥2 Seiten mit Passmarken; 50-mm-Quadrat misst im PDF exakt 50 mm
  (programmatisch im PDF geprüft).
- Würfel-PDF enthält Anleitung mit 6 Schritten und 3D-Bildern.

## WP-05 – MCP-Server
**Abhängig von:** WP-01, WP-04 · **deckt ab:** P1-09

`mcp-server/` (Node.js) gemäß `docs/MCP-SCHNITTSTELLE.md`: projekt_neu/oeffnen/speichern,
vorlagen_liste, vorlage_anwenden, parameter_setzen, linie/form/bild, simulation_pruefen,
vorschau_screenshot (headless Render), anleitung_generieren, export, aufgaben_lesen/aktualisieren.

**Abnahme:**
- Beispiel-Dialog aus der Spezifikation (Blumenkarte A5) läuft end-to-end per Skript:
  am Ende existieren PDF + Screenshots offen/geschlossen.
- Server arbeitet nur unterhalb des Projektordners (Pfad-Ausbruch wird abgelehnt, Test).

## WP-06 – KI-Funktionen: Bilder, Konturen, Ebenen
**Abhängig von:** WP-02 · **deckt ab:** P2-01…P2-03

Bildgenerierung (Anbieter-Adapter, Schlüssel lokal verschlüsselt, Kostenhinweis).
Kantenerkennung: Bild → Kontur → editierbarer Schnittpfad mit Rand-Offset 0–10 mm.
Bild in Tiefenebenen zerlegen (Vorder-/Mittel-/Hintergrund) für Schichtkarten.

**Abnahme:**
- Testbild (PNG mit freigestellter Blume) → Kontur mit 2 mm Rand wird Schnittlinie;
  Punkte editierbar.
- Ohne API-Schlüssel: Funktionen sauber deaktiviert mit Hinweis (kein Absturz).

## WP-07 – 3D-Import & Abwicklung (Canon-Creative-Park-Funktion)
**Abhängig von:** WP-01, WP-04 · **deckt ab:** P2-04, P2-06, P2-08

OBJ/STL-Import → Vereinfachung (Ziel-Flächenzahl per Regler) → Abwicklung in Teile
mit minimalen Nähten → Klebelaschen + Teilenummern automatisch → Texturen/Farben
wandern mit aufs 2D-Muster. Parametrische Gebäude (Haus mit Fenstern/Türen) als Vorlagen.

**Abnahme:**
- Mitgeliefertes Low-Poly-Modell (z. B. Fuchs, ~150 Flächen) → druckbares Muster,
  jede Lasche hat Gegen-Kante mit gleicher Nummer; Abwicklungs-Fläche = 3D-Oberfläche ±1 %.
- Haus-Vorlage: Grundmaße + Dachwinkel einstellbar, faltet in 3D korrekt.

## WP-08 – Mechanik-Bausteine & Verschlüsse
**Abhängig von:** WP-02, WP-03 · **deckt ab:** P3-05, P3-06 (Konzept M1b)

Anklippbare Mechaniken: V-Faltung, Box-Faltung, Drehscheibe, Hebel – Position/Winkel/
Öffnungsrichtung als Parameter, Faltlinien werden automatisch erzeugt, 3D sofort animiert.
Ineinandergreifende Verschlüsse: Twist-Verschluss / übergreifende Blütenblätter mit
automatischer Überlappungs- und Einschnitt-Berechnung.

**Abnahme:**
- „V-Faltung, 100 mm vom linken Rand, öffnet 45° nach rechts" per Dialog anlegen →
  korrekte Linien im 2D, korrekte Bewegung in 3D, zugeklappt flach (Kollisionstest grün).
- Twist-Verschluss mit 6 Blättern schließt in 3D ohne Durchdringung.

## WP-09 – Mandala-Generator
**Abhängig von:** WP-02 · **deckt ab:** P2-07 (Konzept M3b)

Segment-Editor (Kreisausschnitt), Wiederholung n=4…32 mit Spiegel-Option, Live-Vorschau.
Export wie alle Muster (Druck/SVG/DXF); optional als Blüten-Basis für M3 verwenden.

**Abnahme:**
- Segment mit 3 Linien + 1 Bogen, n=12, Spiegel an → geschlossenes Mandala ohne
  doppelte Linien an den Nahtstellen; Plotter-SVG enthält nur Schnittebene.

## WP-10 – Steckbau, 3D-Druck-Rahmen, Plotter/Laser-Profile
**Abhängig von:** WP-07 · **deckt ab:** P3-01…P3-04

Silhouette → Quer-Scheiben mit Schlitzen (Schlitzbreite = Materialstärke + Toleranz).
Steck-Reihenfolge-Animation mit Nummern. STL-Export für Rahmen/Sockel passend zum
Umriss. DXF-Export; Export-Profile Silhouette/Cricut/LightBurn (Schneiden vs. Rillen).

**Abnahme:**
- Tier-Silhouette + 8 Scheiben, 1 mm Pappe → Schlitze 1,1 mm im Muster (Test misst nach).
- STL öffnet fehlerfrei (manifold) in einem Slicer-Check-Skript.

## WP-11 – Inverse Konstruktion (Bibliothek)
**Abhängig von:** WP-03, WP-08 · **deckt ab:** P4-01…P4-03

Flachlegbarkeits-Prüfung als Engine-Funktion. Lösungs-Bibliothek: Origamic-Architecture-
Haus, Box-Türme, Treppen – Nutzer wählt Zielobjekt + Maße, Programm erzeugt Faltlinien
automatisch und verweigert unbaubare Kombinationen mit verständlicher Meldung.

**Abnahme:**
- „Haus 60×40×50 auf A5-Karte" → generierte Karte faltet in 3D korrekt auf,
  liegt zu 100 % flach bei t=0; drei Unbaubar-Fälle liefern klare Fehlermeldungen.

## WP-12 – Komfort & Feinschliff
**Abhängig von:** alle · **deckt ab:** P1-Reste, V-005…V-008

Autosave (2 min, 10 Stände), Tastenkürzel, Vorlagen-Vorschaubilder, eigene Projekte als
Vorlage speichern, Beispielprojekte-Ordner (fertige Schultüten-Blüte!), DE/EN-Umschalter,
Tablet-Bedienung (Touch-Pan/Pinch), Einstellungs-Dialog (Einheiten, Theme, Schlüssel).

**Abnahme:**
- Definition-of-Done-Liste oben: jeder Punkt abgehakt, jeweils mit Test-Protokoll-Eintrag.

---

## Meilenstein-Reihenfolge

| Meilenstein | Pakete | Ergebnis |
|---|---|---|
| M-A „stabile Basis" | WP-01, WP-02 | Editor vollwertig, alles getestet |
| M-B „druckreif" | WP-03, WP-04 | maßhaltige PDFs mit Anleitung |
| M-C „KI-steuerbar" | WP-05, WP-06 | MCP + Bild-KI |
| M-D „3D komplett" | WP-07, WP-08, WP-09 | Import, Mechaniken, Mandala |
| M-E „v1.0 fertig" | WP-10, WP-11, WP-12 | Definition of Done erfüllt |
