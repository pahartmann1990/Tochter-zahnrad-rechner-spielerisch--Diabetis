# 🎴 PapierFalt-Studio

**Das Programm zum Entwerfen von Pop-up-Karten, Schichtkarten (3D-Ebenen), Papier-Blumen, Schultüten-Blüten und 3D-Papiermodellen – mit Falt-Simulation, Druckvorlagen, Klebeanleitung und KI-Schnittstelle.**

---

## Was ist das?

PapierFalt-Studio ist ein Bastel-Design-Programm für Papier und Pappe:

- 🃏 **Pop-up-Karten** entwerfen (V-Faltung, Box-Faltung, Zug-Mechaniken)
- 🌸 **Blumen & Schultüten-Blüten** mit Ringraster – Blätter entfalten sich beim Öffnen
- 🗂️ **Schichtkarten** (Shadowbox): mehrere Ebenen übereinander für einen 3D-Effekt
- 🦊 **3D-Papiermodelle** (Tiere, Gebäude – wie bei Canon Creative Park) mit Klebelaschen
- 🧩 **Steckbausätze**: 2D-Teile entwerfen, die zu 3D zusammengesteckt werden
- 🖨️ **Druckvorlagen** in Originalgröße (DIN A4/A3) mit Schnitt- und Faltlinien
- 📋 **Klebe- und Montageanleitung** mit nummerierten Teilen und Reihenfolge
- 🎬 **Falt-Vorschau**: Schieberegler von „geschlossen" bis „offen" – jede Faltlinie bewegt sich wie ein Scharnier
- 🤖 **KI-Schnittstelle (MCP)**: eine KI kann Karten entwerfen, Parameter setzen, Bilder generieren und exportieren

## Schnellstart (Prototyp)

Der Prototyp ist eine Web-App – **keine Installation nötig**:

1. Ordner `app/` öffnen
2. `index.html` im Browser öffnen (Doppelklick genügt – läuft komplett offline, Three.js liegt lokal in `app/vendor/`)
3. Links eine **Vorlage** wählen (z. B. „Blüte / Schultüte")
4. Rechts die **Parameter** einstellen (Größe, Blütenblätter, Winkel …)
5. Unten den **Öffnungs-Regler** bewegen → die 3D-Vorschau faltet sich auf und zu
6. **Drucken** → das Schnittmuster kommt in Originalgröße aus dem Drucker

## Projektstruktur

```
├── README.md                  ← diese Datei
├── docs/
│   ├── KONZEPT.md             ← das komplette Programm-Konzept (Pflichtlektüre!)
│   ├── AUFGABEN.md            ← Aufgabenliste für die Programmier-KI
│   │                            (zu tun / getan / zu testen / getestet / Bugs / behoben / Verbesserungen)
│   ├── MCP-SCHNITTSTELLE.md   ← wie eine KI das Programm fernsteuert (MCP-Tools)
│   └── DATEIFORMAT.md         ← das Projekt-Dateiformat .pfs (JSON)
└── app/                       ← lauffähiger Prototyp (Phase 0)
    ├── index.html
    ├── css/style.css
    ├── vendor/                ← Three.js lokal (App läuft offline)
    └── js/
        ├── engine/            ← Kern-Bibliothek (reine Funktionen, Browser + Node)
        │   ├── geometry.js    ← Faltmathematik (Kegel, V-Faltung, Ringraster, Schlitze)
        │   └── patterns.js    ← parametrische Vorlagen + 2D-Schnittmuster-Generator
        ├── app.js             ← Hauptlogik, UI, Speichern/Laden, Export, Druck
        └── fold3d.js          ← 3D-Falt-Simulation (Three.js, Scharnier-Kinematik)
```

## Die wichtigsten Dokumente

| Dokument | Inhalt |
|---|---|
| [AGENTS.md](AGENTS.md) | Arbeitsanweisung für Programmier-KIs (Codex/GPT liest sie automatisch): Rollen, Regeln, Testen |
| [docs/ARBEITSPAKETE.md](docs/ARBEITSPAKETE.md) | Der Bauplan zum fertigen Programm: 12 Arbeitspakete mit Abnahmekriterien + Definition of Done |
| [docs/KONZEPT.md](docs/KONZEPT.md) | Vision, alle Module, Menüstruktur, Falt-Engine, Vorschau, Material, Druck, KI, Roadmap, Stolperfallen |
| [docs/AUFGABEN.md](docs/AUFGABEN.md) | Lebende Aufgabenliste für Mensch **und** Programmier-KI mit Status-Tracking |
| [docs/MCP-SCHNITTSTELLE.md](docs/MCP-SCHNITTSTELLE.md) | MCP-Server-Design: Tools, Parameter, Beispiel-Dialoge |
| [docs/DATEIFORMAT.md](docs/DATEIFORMAT.md) | `.pfs`-Format, Import/Export (SVG, PDF, PNG, DXF, STL-Rahmen) |

## Linien-Legende (überall im Programm gleich)

| Linie | Bedeutung | Darstellung |
|---|---|---|
| ——— durchgezogen schwarz | **Schnittlinie** (schneiden) | `cut` |
| – ⋅ – ⋅ – rot | **Bergfalte** (Falz nach oben/vorne) | `mountain` |
| – – – blau | **Talfalte** (Falz nach unten/hinten) | `valley` |
| ┄┄┄ grau | **Perforation** (ritzen/rillen) | `score` |
| schraffierte Fläche | **Klebelasche** | `glue` |

## Lizenz & Hinweis

Privates Bastelprojekt. KI-generierte Bilder: Nutzungsrechte des jeweiligen Bild-Generators beachten.
