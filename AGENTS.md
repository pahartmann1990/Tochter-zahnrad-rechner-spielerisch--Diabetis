# AGENTS.md – Arbeitsanweisung für Programmier-KIs (Codex/GPT & Co.)

> Diese Datei wird von Codex automatisch gelesen. Sie gilt für **jede** KI,
> die in diesem Repository Code schreibt.

## Rollenverteilung

| Rolle | Wer | Aufgabe |
|---|---|---|
| Auftraggeber | Patrick (pahartmann1990) | entscheidet, was gebaut wird; testet am echten Gerät |
| **Orchestrator** | Claude | schreibt Konzept & Arbeitspakete, prüft Ergebnisse, koordiniert |
| **Implementierer** | Codex/GPT | setzt die Arbeitspakete um: Code, Tests, Bugfixes |

Der Implementierer **erfindet keine neuen Anforderungen** und ändert keine
Architektur-Entscheidungen. Wenn ein Arbeitspaket unklar oder widersprüchlich ist:
Frage als Notiz in `docs/AUFGABEN.md` (Abschnitt Arbeitsjournal) hinterlassen,
das Paket überspringen und mit dem nächsten weitermachen.

## Pflichtlektüre (in dieser Reihenfolge)

1. `docs/KONZEPT.md` – was das Programm ist und wie es sich verhalten muss
2. `docs/ARBEITSPAKETE.md` – **die Aufträge**: was als Nächstes zu bauen ist, mit Abnahmekriterien
3. `docs/AUFGABEN.md` – Status-Tracking, Bug-Log, Test-Protokoll (**vor jedem Commit aktualisieren!**)
4. `docs/DATEIFORMAT.md` und `docs/MCP-SCHNITTSTELLE.md` – wenn das Paket Dateiformat oder MCP berührt

## Arbeitsregeln

1. **Ein Arbeitspaket nach dem anderen**, in der Reihenfolge aus `docs/ARBEITSPAKETE.md`
   (Abhängigkeiten beachten). Paket erst abschließen, wenn **alle** Abnahmekriterien erfüllt sind.
2. **Nichts Bestehendes kaputt machen**: Nach jeder Änderung muss der Smoke-Test laufen
   (siehe „Testen" unten). Alle 4 bestehenden Vorlagen müssen weiter funktionieren.
3. **Status pflegen**: In `docs/AUFGABEN.md` Status setzen (⬜→🔨→✅→🧪→✔️), Bugs als B-Nummer
   eintragen (auch selbst verursachte!), Tests ins Test-Protokoll, Journal-Zeile ergänzen.
4. **Kleine Commits** mit klaren Botschaften: `WP-03: PDF-Export mehrseitig (P1-07)`.
5. **Deutsch**: UI-Texte, Kommentare, Doku und Anleitungstexte sind deutsch.
6. **Einheiten**: intern immer Millimeter, Winkel in Grad im UI / Radiant in der Mathematik.
7. **Ein Datenmodell**: 2D-Muster, 3D-Vorschau, Export und Anleitung entstehen aus derselben
   Datenquelle (Konzept §14.10). Keine Parallel-Datenhaltung.
8. **file://-Regel**: `app/index.html` muss per Doppelklick laufen – keine ES-Module,
   keine CDN-Pflicht, keine Build-Pflicht für den Kern. Ein optionaler Build (z. B. für den
   MCP-Server) ist ok, darf aber die Doppelklick-Nutzung nicht brechen.
   Abhängigkeiten lokal nach `app/vendor/` legen.
9. **Bedienbarkeit** (Konzept §4.4): Seitenleisten scrollen immer normal; Mausrad zoomt nur
   auf der Zeichenfläche. Diese Regel bei jedem neuen Panel einhalten.
10. **Keine Geheimnisse committen**: API-Schlüssel u. Ä. niemals ins Repo.

## Testen

- Smoke-Test (Pflicht nach jeder Änderung): headless Chromium (Playwright) –
  `index.html` laden, alle Vorlagen durchschalten, Öffnungs-Regler 0/50/100 %,
  **keine Konsolenfehler**. Referenz-Skript: siehe `tests/` (falls noch nicht
  vorhanden: im ersten Arbeitspaket anlegen, Vorlage im Test-Protokoll T-001 beschrieben).
- Geometrie-Tests (Node, ohne Browser) für jede neue Engine-Funktion:
  Kegel-Abwicklung, V-Faltungs-Formel, Schlitzbreite, Abwicklungs-Flächentreue.
- Vor „✔️ getestet" müssen die Testschritte real ausgeführt worden sein – nie blind abhaken.

## Technik-Leitplanken

- Frontend: Vanilla JS + SVG (2D) + Three.js aus `app/vendor/` (3D). Kein Framework-Rewrite.
- Neue Kernlogik nach `app/js/engine/` (reine Funktionen, keine DOM-Zugriffe) –
  dieselben Funktionen treiben später UI, Tests und MCP-Server.
- MCP-Server: Node.js in `mcp-server/`, nutzt die Engine direkt (kein UI-Scripting).
- Zielplattform: aktueller Chrome/Firefox/Edge, Desktop zuerst, Tablet als Bonus.
