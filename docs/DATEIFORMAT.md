# Dateiformat `.pfs` (PapierFalt-Studio-Projekt)

> Ein `.pfs` ist eine **JSON-Datei** (UTF-8). Menschen- und KI-lesbar, versionierbar in Git,
> einfach zu erzeugen. Alle Maße in **Millimetern**, Winkel in **Grad**.

## Aufbau

```json
{
  "format": "pfs",
  "version": 1,
  "name": "Schultüten-Blüte für Emma",
  "erstellt": "2026-07-18T10:00:00Z",
  "geaendert": "2026-07-18T10:30:00Z",

  "material": {
    "staerke_mm": 0.3,
    "grammatur": 220,
    "name": "Tonkarton rosa"
  },

  "vorlage": {
    "id": "bluete",
    "parameter": {
      "blattanzahl": 8,
      "blattlaenge": 60,
      "blattbreite": 28,
      "ringradius": 35,
      "kegelhoehe": 120,
      "oeffnungswinkel": 80
    }
  },

  "eigeneLinien": [
    { "typ": "cut",      "punkte": [[10, 10], [50, 10]] },
    { "typ": "mountain", "punkte": [[10, 30], [50, 30]] },
    { "typ": "valley",   "punkte": [[10, 50], [50, 50], [70, 60]] }
  ],

  "editor": {
    "version": 1,
    "objects": [
      {
        "id": "star-1",
        "type": "star",
        "lineType": "cut",
        "points": [[40,25], [44,36], "…"],
        "d": "M 40 25 L … Z",
        "transform": { "x": 0, "y": 0, "rotation": 0, "scaleX": 1, "scaleY": 1 }
      }
    ]
  },

  "bilder": [
    {
      "id": "img1",
      "quelle": "eingebettet",
      "daten": "data:image/png;base64,…",
      "x": 20, "y": 40, "breite": 60, "hoehe": 45,
      "drehung": 0,
      "teil": "blatt_1",
      "kontur": { "erkannt": true, "rand_mm": 2, "pfad": [[0,0], [5,2], "…"] }
    }
  ],

  "anleitungNotizen": "Zugband erst nach dem Trocknen einfädeln.",

  "ansicht": {
    "oeffnung": 0.75,
    "zoom": 1.0,
    "panX": 0, "panY": 0
  }
}
```

## Felder

| Feld | Pflicht | Beschreibung |
|---|---|---|
| `format`, `version` | ja | immer `"pfs"`; Version für spätere Migrationen |
| `name` | ja | Projektname |
| `material` | ja | Papierstärke (mm) und Grammatur – fließt in Schlitzbreite & Falz-Kompensation ein |
| `vorlage.id` | ja | eine der Vorlagen: `vfold`, `bluete`, `schichtkarte`, `wuerfel`, später mehr |
| `vorlage.parameter` | ja | Schlüssel/Wert; unbekannte Schlüssel werden ignoriert, fehlende mit Standardwerten gefüllt |
| `eigeneLinien[]` | nein | vom Nutzer gezeichnete Linien; `typ` ∈ `cut · mountain · valley · score · perforation`; `punkte` = Polylinie in mm |
| `editor` | nein | frei erstellte Formen, Bezier-Pfade und Klebelaschen einschließlich Linientyp und Transformation; `lineType` ∈ `cut · mountain · valley · score · perforation · print`; Klebelaschen speichern zusätzlich Außenkontur (`cutD`) und Grundfalz (`foldD`) |
| `bilder[]` | nein | platzierte Bilder; im Browser-Prototyp ausschließlich `quelle: eingebettet` mit `data:image/...;base64` für PNG, JPEG, GIF oder WebP. Externe URLs und relative Dateipfade werden beim Laden aus Sicherheitsgründen abgelehnt. |
| `anleitungNotizen` | nein | eigener Text, der an die generierte Anleitung angehängt wird |
| `ansicht` | nein | zuletzt aktive Ansicht (nur Komfort, keine inhaltliche Bedeutung) |

## Regeln

1. **Vorwärtskompatibel lesen**: unbekannte Felder beim Laden behalten und beim Speichern
   unverändert zurückschreiben (damit ältere Programmversionen nichts zerstören).
2. **Millimeter, Punkt als Dezimaltrenner**, keine Einheiten-Strings in Zahlenfeldern.
3. Koordinatensystem 2D: Ursprung links oben, x nach rechts, y nach unten (wie SVG).
4. `.pfs.json` als Doppel-Endung ist erlaubt (praktisch für Editoren); das Programm
   akzeptiert `.pfs` und `.pfs.json`.
5. **Keine automatischen Netzwerkzugriffe:** Bilddaten aus nicht vertrauenswürdigen Projekten
   dürfen keine HTTP-/HTTPS- oder Dateiverweise enthalten; erlaubt sind nur unterstützte,
   eingebettete Bild-Daten-URLs.

## Export-Formate (Abbildung aus .pfs)

| Format | Inhalt | Linien-Kodierung |
|---|---|---|
| **SVG** | Schnittmuster 1:1 in mm | Farbe & Strichmuster: cut = schwarz durchgezogen · mountain = rot strichpunktiert · valley = blau gestrichelt · score = grau gepunktet; zusätzlich `data-linetype`-Attribut für Plotter-Software |
| **PDF** | Druckseiten (A4/A3) + Anleitung | wie SVG, plus Kontrollquadrat 50 mm & Passmarken |
| **PNG** | Vorschau/Teilen | Render der 2D- oder 3D-Ansicht |
| **DXF** | Lasercutter | Layer = Linientyp (CUT, MOUNTAIN, VALLEY, SCORE) |
| **STL** | 3D-Druck-Rahmen (Phase 3) | erzeugter Rahmen/Sockel, kein Papierteil |

## Beispiel: minimales gültiges Projekt

```json
{
  "format": "pfs",
  "version": 1,
  "name": "Test",
  "material": { "staerke_mm": 0.1, "grammatur": 80 },
  "vorlage": { "id": "vfold", "parameter": {} }
}
```
