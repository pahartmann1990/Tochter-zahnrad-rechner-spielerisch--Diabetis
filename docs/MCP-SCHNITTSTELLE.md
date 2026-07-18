# MCP-Schnittstelle – eine KI steuert PapierFalt-Studio

> Spezifikation für den MCP-Server (Phase 1, Aufgabe P1-09).
> MCP = Model Context Protocol: ein Standard, mit dem KI-Assistenten (z. B. Claude)
> Programme über definierte „Tools" fernsteuern können.

## Grundprinzip

```
   Nutzer ↔ KI (Claude o. ä.) ↔ MCP-Server ↔ Kern-Bibliothek (engine/) ↔ Projektdatei .pfs
                                                    ↑
                                    dieselbe Bibliothek treibt auch die UI an
```

- Der MCP-Server ist ein **Node.js-Prozess** (`mcp-server/`), der die Kern-Bibliothek
  direkt aufruft – **kein** Klicken in der UI, sondern echte Funktionsaufrufe.
- Alles, was die KI kann, kann der Mensch auch (und umgekehrt). Eine Aktion der KI ist
  im Undo-Verlauf sichtbar und rückgängig machbar.
- Screenshots der 2D-/3D-Ansicht rendert der Server headless (gleicher Code wie die App).

## Tools (Übersicht)

| Tool | Zweck |
|---|---|
| `projekt_neu` | neues Projekt anlegen |
| `projekt_oeffnen` / `projekt_speichern` | .pfs laden/speichern |
| `vorlagen_liste` | verfügbare Vorlagen + deren Parameter abfragen |
| `vorlage_anwenden` | Vorlage mit Parametern ins Projekt laden |
| `parameter_setzen` | einzelne Parameter ändern (z. B. Blattanzahl 8) |
| `linie_hinzufuegen` | Schnitt-/Berg-/Tal-Linie oder Pfad hinzufügen |
| `form_hinzufuegen` | Rechteck/Kreis/Stern/Herz/Polygon hinzufügen |
| `bild_einfuegen` | Bild (Datei/Base64/URL) auf ein Teil legen |
| `bild_generieren` | KI-Bild erzeugen (delegiert an konfigurierten Anbieter) |
| `kontur_erkennen` | Bildkante → Schnittlinie (mit Rand-Offset) |
| `vorschau_screenshot` | PNG der 2D- oder 3D-Ansicht bei Öffnung t (0–1) |
| `simulation_pruefen` | Kollisions-/Machbarkeitsprüfung, liefert Warnliste |
| `anleitung_generieren` | Klebe-/Montageanleitung als Markdown/PDF |
| `export` | SVG/PDF/PNG/DXF/STL erzeugen |
| `aufgaben_lesen` / `aufgaben_aktualisieren` | docs/AUFGABEN.md lesen/pflegen (für Programmier-KI) |

## Tool-Definitionen (JSON-Schema, Auszug)

### `projekt_neu`
```json
{
  "name": "projekt_neu",
  "description": "Legt ein neues Projekt an.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "name":          { "type": "string" },
      "einheit":       { "type": "string", "enum": ["mm"], "default": "mm" },
      "papier_staerke_mm": { "type": "number", "default": 0.3 },
      "grammatur":     { "type": "number", "default": 220 }
    },
    "required": ["name"]
  }
}
```

### `vorlage_anwenden`
```json
{
  "name": "vorlage_anwenden",
  "description": "Lädt eine parametrische Vorlage in das aktuelle Projekt.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "vorlage": { "type": "string",
        "enum": ["vfold", "bluete", "schichtkarte", "wuerfel", "boxfold", "pulltab", "haus"] },
      "parameter": { "type": "object",
        "description": "Schlüssel/Wert gemäß vorlagen_liste, z. B. {\"blattanzahl\": 8, \"kartenbreite\": 148}" }
    },
    "required": ["vorlage"]
  }
}
```

### `vorschau_screenshot`
```json
{
  "name": "vorschau_screenshot",
  "description": "Rendert die aktuelle Szene als PNG. Damit prüft die KI offene und geschlossene Position.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "ansicht":  { "type": "string", "enum": ["2d", "3d"], "default": "3d" },
      "oeffnung": { "type": "number", "minimum": 0, "maximum": 1, "default": 1,
                    "description": "0 = geschlossen, 1 = offen" },
      "kamera":   { "type": "string", "enum": ["front", "seite", "oben", "iso"], "default": "iso" },
      "breite_px": { "type": "integer", "default": 800 }
    }
  }
}
```

### `simulation_pruefen`
```json
{
  "name": "simulation_pruefen",
  "description": "Prüft Machbarkeit: Kollisionen beim Schließen, Elemente außerhalb der Karte, Schlitzbreite vs. Materialstärke, zu viele Lagen.",
  "inputSchema": { "type": "object", "properties": {} }
}
```
Antwort-Beispiel:
```json
{ "ok": false, "warnungen": [
  { "code": "RAGT_UEBER_RAND", "teil": "bluete", "detail": "ragt bei t=0 4.2 mm über die Kartenkante" }
] }
```

### `export`
```json
{
  "name": "export",
  "description": "Exportiert das Projekt.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "format": { "type": "string", "enum": ["svg", "pdf", "png", "dxf", "stl_rahmen"] },
      "seitenformat": { "type": "string", "enum": ["A4", "A3", "Letter"], "default": "A4" },
      "mit_anleitung": { "type": "boolean", "default": true },
      "ziel_pfad": { "type": "string" }
    },
    "required": ["format"]
  }
}
```

## Beispiel-Dialog (so benutzt eine KI die Tools)

> **Nutzer:** „Mach mir eine A5-Klappkarte. Beim Aufklappen soll sich eine rosa Blume mit
> 8 Blättern entfalten. Papier: Tonkarton 220 g."

1. `projekt_neu {name:"Blumenkarte", papier_staerke_mm:0.3, grammatur:220}`
2. `vorlagen_liste {}` → KI sieht: `vfold` hat Parameter `kartenbreite, kartenhoehe, vwinkel, …`
3. `vorlage_anwenden {vorlage:"vfold", parameter:{kartenbreite:148, kartenhoehe:210}}`
4. `bild_generieren {prompt:"rosa Blüte, Aquarell, freigestellt", ziel:"element"}`
5. `kontur_erkennen {teil:"element", rand_mm:2}` → Blüte wird ausgeschnitten
6. `simulation_pruefen {}` → Warnung „ragt 4 mm über den Rand" → `parameter_setzen {elementgroesse:52}`
7. `vorschau_screenshot {oeffnung:0}` und `{oeffnung:1}` → KI kontrolliert beide Positionen
8. `anleitung_generieren {}` + `export {format:"pdf"}` → fertig, PDF an den Nutzer.

## Sicherheit & Grenzen

- Der MCP-Server arbeitet **nur** im Nutzerdaten-Ordner (`projekte/`, `exporte/` …) –
  keine beliebigen Dateipfade.
- KI-Bildgenerierung nur mit hinterlegtem Schlüssel; Kosten werden im Antwortobjekt gemeldet.
- Jede schreibende Aktion landet im Undo-Verlauf; `projekt_speichern` überschreibt nie
  ungefragt eine fremde Datei (`ueberschreiben:true` nötig).
- Große Binärdaten (Bilder, PDFs) werden als Datei-Pfad zurückgegeben, nicht als Base64-Wand.

## Übergangslösung im Prototyp (Phase 0)

Der Prototyp hat noch keinen MCP-Server, aber schon **KI-freundliche Ankerpunkte**:
- Das komplette Projekt ist jederzeit als JSON (`.pfs`) exportier-/importierbar – eine KI
  kann die Datei direkt erzeugen oder verändern (Format in [DATEIFORMAT.md](DATEIFORMAT.md)).
- Alle Vorlagen-Generatoren sind reine Funktionen in `app/js/templates.js` –
  genau die Funktionen, die später hinter den MCP-Tools stehen.
