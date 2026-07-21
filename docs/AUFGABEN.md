# AUFGABEN.md – Aufgabenliste für die Programmier-KI (und Menschen)

> **Diese Datei ist das Arbeitsgedächtnis des Projekts.**
> Jede KI-Sitzung und jeder Mensch, der am Projekt arbeitet:
> 1. liest zuerst [KONZEPT.md](KONZEPT.md), dann diese Datei,
> 2. sucht sich die nächste offene Aufgabe (oberste mit Status ⬜, Prioritäten beachten),
> 3. setzt den Status auf 🔨, arbeitet, testet,
> 4. **aktualisiert diese Datei vor dem Commit** (Status, Test-Protokoll, Bug-Log),
> 5. trägt gefundene Bugs und Verbesserungsideen sofort ein – auch fremde Baustellen.

## Status-Legende

| Symbol | Bedeutung |
|---|---|
| ⬜ | zu tun |
| 🔨 | in Arbeit (mit Datum + wer) |
| ✅ | erledigt (implementiert, noch nicht getestet) |
| 🧪 | zu testen (Testschritte stehen in der Aufgabe) |
| ✔️ | getestet & bestanden (mit Datum, siehe Test-Protokoll) |
| 🐞 | Fehler gefunden (siehe Bug-Log, Bug-Nr. angeben) |
| 🔧 | Fehler behoben (Bug-Nr. + Commit angeben) |
| 💡 | Verbesserungsidee (siehe Verbesserungs-Log) |
| ⭐ | Verbesserung umgesetzt |

**Regeln für die KI:**
- Nie eine Aufgabe als ✔️ markieren, ohne die Testschritte wirklich ausgeführt zu haben.
- Jeder Bug bekommt eine Nummer (B-001, B-002 …), jede Verbesserung V-001, V-002 …
- Kleine Commits, klare Commit-Botschaften (`M3: Blütenblatt-Kurve korrigiert (B-003)`).
- Bei Unklarheit: Frage als Kommentar in die Aufgabe schreiben und die nächste Aufgabe nehmen.

---

## Phase 0 – Prototyp (Grundgerüst)

| ID | Aufgabe | Status |
|---|---|---|
| P0-01 | Projektstruktur, README, Konzept-Dokumente anlegen | ✔️ 2026-07-18 |
| P0-02 | App-Grundgerüst: Layout (Bibliothek links, 2D+3D Mitte, Eigenschaften rechts), scrollbare Panels gemäß Konzept 4.4 | ✔️ 2026-07-18 |
| P0-03 | Vorlage „V-Faltung-Karte": 2D-Muster + 3D-Kinematik (geschlossene Formel) | ✔️ 2026-07-18 |
| P0-04 | Vorlage „Blüte / Schultüte": Ringraster, Kegel-Abwicklung (Kreissektor), Blätter als Scharniere | ✔️ 2026-07-18 |
| P0-05 | Vorlage „Schichtkarte": Ebenen + Explosionsansicht | ✔️ 2026-07-18 |
| P0-06 | Vorlage „Würfel-Box": Kreuz-Abwicklung, Klebelaschen, Falt-Animation | ✔️ 2026-07-18 |
| P0-07 | Öffnungs-Regler (0–100 %) + Knöpfe Geschlossen/Offen + Abspiel-Animation | ✔️ 2026-07-18 |
| P0-08 | 2D-Ansicht: Zoom (Mausrad) + Pan (Ziehen), Linien-Legende, Teile-Nummern | ✔️ 2026-07-18 |
| P0-09 | Linien-Werkzeug: eigene Schnitt-/Berg-/Tal-Linien auf das Muster zeichnen | ✔️ 2026-07-18 |
| P0-10 | Bild einfügen (PNG/JPG) und auf dem Muster platzieren/skalieren | ✔️ 2026-07-18 |
| P0-11 | Speichern/Laden als .pfs (JSON) | ✔️ 2026-07-18 |
| P0-12 | SVG-Export (Linienfarben = Linientypen, mm-Einheiten) | ✔️ 2026-07-18 |
| P0-13 | 1:1-Druck (nur Schnittmuster, echte mm, Kontrollquadrat 50 mm) | ✔️ 2026-07-18 |
| P0-14 | Klebe-/Montageanleitung pro Vorlage im Anleitungs-Panel + im Druck | ✔️ 2026-07-18 |
| P0-15 | Smoke-Test: App lädt ohne Konsolenfehler, alle 4 Vorlagen rendern 2D+3D | ✔️ 2026-07-18 (siehe Test-Protokoll T-001) |

## Phase 1 – Editor & MCP

| ID | Aufgabe | Status |
|---|---|---|
| P1-01 | Undo/Redo für alle Editor-Aktionen | ✔️ 2026-07-21 (T-005) |
| P1-02 | Formen-Werkzeuge: Rechteck, Kreis, Stern, Herz, Bezier-Freihand | ✔️ 2026-07-21 (T-005) |
| P1-03 | Klebelaschen-Werkzeug (Lasche an beliebige Kante, Breite/Winkel parametrisch) | ✔️ 2026-07-21 (T-005) |
| P1-04 | Auswahl/Verschieben/Drehen/Skalieren mit Griffen; Ausrichten & Raster-Fang | ✔️ 2026-07-21 (T-005) |
| P1-05 | Kollisionsprüfung: Popup-Element vs. Kartenkontur bei t=0, Warnung in Statusleiste | ⬜ |
| P1-06 | Falz-Kompensation nach Materialstärke (Konzept 5.3) | ⬜ |
| P1-07 | PDF-Export (mehrseitig, 1:1, Anleitung angehängt) | ⬜ |
| P1-08 | Anleitung-Generator mit 3D-Schrittbildern (Montage-Reihenfolge-Modus) | ⬜ |
| P1-09 | MCP-Server (Node.js) gemäß MCP-SCHNITTSTELLE.md, Tools: projekt_neu, vorlage_anwenden, parameter_setzen, vorschau_screenshot, export | ⬜ |
| P1-10 | Kern-Bibliothek aus app/js in engine/ extrahieren (UI-frei, testbar) | ✔️ 2026-07-21 (T-004): `engine/geometry.js` + `engine/patterns.js` (alle Muster-Generatoren) laufen in Browser UND Node; die Faltmathematik der Kinematik liegt in geometry.js, nur die THREE-Mesh-Erzeugung bleibt bewusst in fold3d.js |
| P1-11 | Automatische Tests für Geometrie (Kegel-Abwicklung, V-Faltung-Formel, Schlitzbreite) | ✔️ 2026-07-21 (T-002); Smoke-Test jetzt im Repo unter tests/ (T-003) |
| P1-12 | Pull-Tab-Mechanik als Vorlage (Zuglasche bewegt Element) | ⬜ |
| P1-13 | Zugband-Mechanik für Schultüten-Blüte (Band ziehen → Blätter öffnen) | ⬜ |

## Phase 2 – KI & 3D

| ID | Aufgabe | Status |
|---|---|---|
| P2-01 | KI-Bildgenerierung (Anbieter wählbar, Schlüsselverwaltung, Kostenanzeige) | ⬜ |
| P2-02 | Kantenerkennung: Bild → Kontur → Schnittlinie (Rand-Offset einstellbar) | ⬜ |
| P2-03 | Bild in Tiefenebenen zerlegen (für Schichtkarten) | ⬜ |
| P2-04 | OBJ/STL-Import + automatische Abwicklung mit Klebelaschen + Nummerierung | ⬜ |
| P2-05 | Nesting (Teile platzsparend auf Bögen) + Poster-Splitting mit Passmarken | ⬜ |
| P2-06 | Parametrische Gebäude (Haus, Turm, Fenster/Türen-Editor) | ⬜ |
| P2-07 | Mandala-Generator: 1 Segment zeichnen → n-fach radial wiederholen (Konzept M3b) | ⬜ |
| P2-08 | 3D-Import-Pipeline: Objekt vereinfachen (Dreiecke/Vierecke reduzierbar per Regler), Textur/Farben mit auf die Abwicklung übernehmen | ⬜ |

## Phase 3 – Steckbau & 3D-Druck-Rahmen

| ID | Aufgabe | Status |
|---|---|---|
| P3-01 | Steckbausatz-Generator: Silhouette → Quer-Scheiben mit Schlitzen (Materialstärke!) | ⬜ |
| P3-02 | Steck-Reihenfolge-Animation (Teil 1 → 2 → …, Nummern eingeblendet) | ⬜ |
| P3-03 | STL-Export: Rahmen/Sockel passend zum Modellumriss (wie gekaufte Bausätze) | ⬜ |
| P3-04 | DXF-Export für Lasercutter + Plotter-Profile (Schneiden/Rillen als getrennte Ebenen, Silhouette/Cricut/LightBurn getestet) | ⬜ |
| P3-05 | Mechanik-Bausteine („Clips"): anklippbare Mechaniken (V-Faltung, Drehscheibe, Hebel) erzeugen ihre Faltlinien automatisch an gewählter Position/Winkel (Konzept M1b) | ⬜ |
| P3-06 | Ineinandergreifende Verschlüsse: Twist-Verschluss / übergreifende Blütenblätter, Überlappung + Einschnitte automatisch berechnet | ⬜ |

## Phase 4 – Inverse Konstruktion (Fernziel)

| ID | Aufgabe | Status |
|---|---|---|
| P4-01 | Flachlegbarkeits-Prüfung als eigenständige Engine-Funktion (Voraussetzung für alles Weitere) | ⬜ |
| P4-02 | Lösungs-Bibliothek: Origamic-Architecture-Haus, Box-Türme, Treppen als parametrische Ziel-Objekte | ⬜ |
| P4-03 | „Zugeklappt flach → aufgeklappt 3D-Objekt": automatische Faltlinien-Generierung aus Zielgeometrie | ⬜ |

---

## Test-Protokoll

> Jeder Test bekommt eine Nummer. Format: Was getestet · Wie getestet · Ergebnis.

| Nr. | Datum | Aufgabe | Wie getestet | Ergebnis |
|---|---|---|---|---|
| T-001 | 2026-07-18 | P0-15 Smoke-Test | Headless-Browser (Playwright/Chromium): index.html geladen, alle 4 Vorlagen durchgeschaltet, Öffnungs-Regler bewegt, Konsole auf Fehler geprüft, Screenshot kontrolliert | ✔️ bestanden – keine Konsolenfehler, 2D+3D rendern |
| T-002 | 2026-07-21 | P1-11 Geometrietests | `node tests/geometrie.test.js`: 7 Tests (Kegel-Abwicklung inkl. Bogenlängen-Invariante, V-Faltungs-Formel offen/zu/Einheitsvektor, Ringraster, Schlitzbreite) | ✔️ 7/7 bestanden |
| T-003 | 2026-07-21 | Regression nach Engine-Extraktion | `node tests/smoketest.js` (jetzt im Repo): alle 4 Vorlagen, Regler 0/50/100 %, keine Konsolenfehler | ✔️ bestanden – Verhalten unverändert |
| T-004 | 2026-07-21 | P1-10 Vorlagen in Node | `node tests/vorlagen.test.js`: 12 Tests (Gültigkeit aller Muster, Extremwerte min/max, Teilezahlen, 7 Würfel-Laschen) + Smoke-Regression | ✔️ 12/12 bestanden, Smoke grün |
| T-005 | 2026-07-21 | WP-02 / P1-01…P1-04 Editor-Ausbau | `node tests/editor.test.js`: Command-Stack (100 Schritte), 20× Undo/Redo, 0,5-mm-Raster, Formen, transformationsgenaue Bounds, Klebelaschen-Schnitt/Falz mit kaskadierendem Löschen und semantisch strikte PFS-Validierung/Roundtrip; `node tests/editor-ui.test.js`: 20 Aktionen im Browser, identisches .pfs-JSON einschließlich unbekannter Felder, Stern + Rechtecklasche an gedrehter Form, Auswahlgriffe, gerastertes Skalieren, Escape-Abbruch, atomare Ablehnung defekter PFS-/Parameter-/Materialdaten und externer Bild-URLs ohne Netzabruf, Undo für Legacy-Linien und Bilder sowie konsistente Auswahl neuer Linien | ✔️ 8/8 Engine-Tests + Browser-Abnahmetest bestanden |
| T-006 | 2026-07-21 | Regression nach WP-02 | `node tests/geometrie.test.js` (7/7), `node tests/vorlagen.test.js` (12/12), `node tests/smoketest.js` (alle 4 Vorlagen, Regler 0/50/100 %, keine Konsolenfehler) | ✔️ vollständig bestanden |

**Offene Testfälle (bei jeder Änderung erneut prüfen):**
- [ ] Druck aus Chrome UND Firefox: misst das Kontrollquadrat wirklich 50 mm?
- [ ] .pfs speichern → neu laden → identisches Ergebnis (auch mit eigenen Linien + Bild)?
- [ ] 3D-Vorschau ohne Internet (CDN blockiert): erscheint der Hinweis statt eines Absturzes?
- [ ] Sehr große Bilder (>10 MB) einfügen: bleibt die App bedienbar?
- [ ] Extremwerte: 3 Blütenblätter / 24 Blätter, Kartenbreite 50 mm / 300 mm – kein Chaos im Muster?

## Bug-Log

> Format: B-Nr. · Datum · Beschreibung · Ursache · Status (offen/🔧 behoben mit Commit).

| Nr. | Datum | Beschreibung | Ursache | Status |
|---|---|---|---|---|
| B-001 | 2026-07-18 | App startete per Doppelklick (file://) überhaupt nicht | ES-Module werden vom Browser über file:// blockiert (CORS) | 🔧 behoben – Umbau auf klassische Skripte + lokales Three.js in `app/vendor/` (läuft jetzt auch offline) |
| B-002 | 2026-07-18 | Warn-Overlay „3D nicht verfügbar" war immer sichtbar, auch wenn 3D lief | CSS `display:flex` überstimmt das `hidden`-Attribut | 🔧 behoben – Regel `#three-fallback[hidden]{display:none}` |
| B-003 | 2026-07-18 | Statusleiste warnte „größer als DIN A4", obwohl das Muster quer auf A4 passt | A4-Prüfung kannte nur Hochformat | 🔧 behoben – Prüfung für Hoch- und Querformat |
| – | | *(nächste Bugs hier eintragen!)* | | |

## Verbesserungs-Log

> Ideen sammeln, bewerten (Nutzen hoch/mittel/niedrig), umsetzen, abhaken.

| Nr. | Idee | Nutzen | Status |
|---|---|---|---|
| V-001 | Panels scrollen unabhängig von der Zeichenfläche (Konzept 4.4) | hoch | ⭐ im Prototyp umgesetzt |
| V-002 | Kontrollquadrat 50 mm auf jeder Druckseite | hoch | ⭐ im Prototyp umgesetzt |
| V-003 | Dunkles UI-Design, damit das Muster (weiß) im Vordergrund steht | mittel | ⭐ im Prototyp umgesetzt |
| V-004 | Öffnungs-Animation mit „Abspielen"-Knopf statt nur Regler | mittel | ⭐ im Prototyp umgesetzt |
| V-005 | Vorlagen-Vorschaubilder in der Bibliothek statt nur Text | mittel | ⬜ |
| V-006 | Tastenkürzel (Strg+S speichern, Leertaste = Öffnen/Schließen umschalten) | mittel | ⬜ |
| V-007 | Mehrsprachigkeit (DE/EN) | niedrig | ⬜ |
| V-008 | Beispielprojekte-Ordner mit fertiger Schultüten-Blüte | hoch | ⬜ |

## Arbeitsjournal (was wurde wann getan)

| Datum | Wer | Was |
|---|---|---|
| 2026-07-18 | KI (Claude) | Projekt angelegt: Konzept, Aufgabenliste, MCP-Spezifikation, Dateiformat-Doku, Prototyp mit 4 Vorlagen, 3D-Faltvorschau, Druck & Export. Smoke-Test T-001 bestanden. |
| 2026-07-21 | KI (Claude, Orchestrator) | Konzept erweitert (Mechanik-Bausteine, inverse Konstruktion, Mandala, Plotter/Laser). AGENTS.md + docs/ARBEITSPAKETE.md angelegt: 12 Arbeitspakete mit Abnahmekriterien für Codex/GPT als Implementierer. Nächster Schritt: WP-01. |
| 2026-07-21 | KI (Claude, Orchestrator) | WP-01 begonnen: `app/js/engine/geometry.js` (reine Funktionen, Browser+Node), `tests/geometrie.test.js` (7/7 ✓) und `tests/smoketest.js` (✓) angelegt; templates.js/fold3d.js nutzen jetzt die Engine. Offen in WP-01: restliche Muster-/Kinematik-Extraktion durch Codex. |
| 2026-07-21 | KI (Hermes/Codex, Implementierer) | WP-02 abgeschlossen: Editor-Engine mit Command-Stack (≥100), Undo/Redo, 0,5-mm-Rasterfang, Rechteck/Kreis/Stern/Herz/Vieleck/Bezier, frei wählbaren Linientypen, Auswahlgriffen für Verschieben/Drehen/Skalieren und parametrischen Klebelaschen. Editor-Objekte werden in `.pfs` gespeichert/geladen; T-005 und Regression T-006 bestanden. |
