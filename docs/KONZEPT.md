# PapierFalt-Studio – Das komplette Konzept

> Version 1.0 · Stand: Juli 2026
> Dieses Dokument ist die „Verfassung" des Projekts. Jede Programmier-KI und jeder Mensch,
> der am Projekt arbeitet, liest **zuerst dieses Dokument**, danach [AUFGABEN.md](AUFGABEN.md).

---

## 1. Vision

Ein Programm, mit dem man am Bildschirm **Papier-Bastelprojekte entwirft, faltet, prüft und druckt** –
von der einfachen Pop-up-Karte bis zum 3D-Papiermodell. Der Nutzer (oder eine KI über die
MCP-Schnittstelle) stellt Parameter ein, sieht sofort eine **bewegliche 3D-Vorschau**
(jede Faltlinie verhält sich wie ein Scharnier) und bekommt am Ende:

1. ein **Schnittmuster in Originalgröße** zum Ausdrucken (DIN A4/A3, bei Bedarf auf mehrere Seiten verteilt),
2. eine **nummerierte Klebe- und Montageanleitung** (welches Teil zuerst, wohin kleben, in welcher Reihenfolge),
3. optional Exporte für **Schneideplotter** (SVG/DXF) und **3D-Druck-Rahmen** (STL).

**Leitsatz:** *Was in der 3D-Vorschau funktioniert, funktioniert auch aus Papier.*

## 2. Zielgruppen & Anwendungsfälle

| Wer | Was |
|---|---|
| Eltern / Bastler | Schultüte mit aufklappbarer Blüte, Geburtstags-Pop-up-Karten |
| Kinder (mit Hilfe) | einfache Vorlagen, große Klebelaschen, wenige Teile |
| Fortgeschrittene | eigene Mechaniken, Schichtkarten mit 5+ Ebenen, 3D-Tiere/Gebäude |
| KI-Agenten | entwerfen auf Zuruf komplette Projekte über die MCP-Schnittstelle |

**Konkretes Startprojekt (Referenz-Anwendungsfall):**
Eine **Schultüten-Blüte mit Ringraster**: oben auf der Schultüte sitzt ein Kranz aus
Blütenblättern. Zieht man an einem Band (oder klappt man auf), entfalten sich die Blätter
über eine Blüte nach außen. Parameter: Anzahl Blätter, Blattform, Ring-Durchmesser,
Kegelwinkel der Tüte, Papierstärke.

## 3. Modul-Übersicht

Das Programm besteht aus **6 Modulen**, die alle denselben Editor, dieselbe Vorschau und
denselben Export benutzen:

```
┌────────────────────────────────────────────────────────────┐
│                     PapierFalt-Studio                      │
├──────────────┬──────────────┬──────────────────────────────┤
│ M1 Pop-up-   │ M2 Schicht-  │ M3 Blumen & Ringraster       │
│    Karten    │    karten    │    (Schultüten-Blüte)        │
├──────────────┼──────────────┼──────────────────────────────┤
│ M4 3D-Modelle│ M5 Steck-    │ M6 KI-Assistent              │
│ (Tiere/Häuser│    bausätze  │ (Bilder, Konturen, MCP)      │
│  à la Canon  │    2D → 3D   │                              │
│ CreativePark)│              │                              │
└──────────────┴──────────────┴──────────────────────────────┘
        gemeinsam: Editor · Falt-Engine · 3D-Vorschau ·
        Druck/Export · Anleitung-Generator · Bibliothek
```

### M1 – Pop-up-Karten
- Mechaniken: **V-Faltung** (Klassiker: Blume/Herz klappt auf), **Box-Faltung** (Stufe/Podest),
  **Parallelfaltung**, **Drehscheibe**, **Zuglasche (Pull-Tab)**, **Spirale**.
- Karte hat immer **offene und geschlossene Position**; die Engine prüft:
  *Passt das Element beim Schließen vollständig in die Karte?* (Kollisionsprüfung)
- Mehrere Mechaniken pro Karte kombinierbar (Ebenen-Prinzip).

### M2 – Schichtkarten (Shadowbox / 3D-Ebenen)
- N Ebenen (typisch 3–8) übereinander, durch **Abstandshalter** (3D-Klebepads oder gefaltete
  Papierstreifen) getrennt.
- Jede Ebene = ein Bild/eine Form mit **Aperture** (Ausschnitt), hinten das Vollbild.
- Vorschau: **Explosionsansicht** per Schieberegler (gestapelt ↔ auseinandergezogen),
  damit man die Reihenfolge sieht.
- KI-Funktion: ein Bild automatisch in Tiefenebenen zerlegen (Vordergrund/Mitte/Hintergrund).

### M3 – Blumen & Ringraster (Schultüten-Modul)
- **Ringraster**: Elemente (Blätter, Zacken, Laschen) werden radial um einen Ring/Kreis
  angeordnet – Anzahl, Winkelversatz, Radius parametrisch.
- Blütenblätter sind Scharniere am Ring: Öffnungs-Regler = Blätter falten sich von
  „geschlossene Knospe" bis „voll entfaltet".
- Schultüten-Kegel als **Kreissektor-Abwicklung** (Radius + Kegelwinkel → Sektor-Winkel wird
  automatisch berechnet), mit Klebelasche.
- Zugmechanik (Band durch Mittelloch) als optionale Mechanik: Band ziehen → Blätter öffnen.

### M4 – 3D-Papiermodelle (Tiere, Gebäude, Deko)
- Wie Canon Creative Park: **3D-Form → Abwicklung (Unfolding) → Teile-Bögen mit
  Klebelaschen + Nummern + Anleitung**.
- Phase 1: fertige parametrische Grundkörper (Würfel, Quader, Pyramide, Kegel, Prisma, Haus)
  → daraus Gebäude zusammensetzen.
- Phase 2: Low-Poly-Import (OBJ/STL) → automatische Abwicklung mit minimalen Nähten,
  Klebelaschen-Automatik, Teile-Nummerierung, Montagereihenfolge.
- Jede Klebelasche bekommt eine Nummer; die Anleitung sagt: „Lasche 7 an Kante 7 kleben".

### M5 – Steckbausätze (2D-Teile → 3D stecken, ohne Kleben)
- Teile mit **Schlitzen** (Slot-Verbindung, wie Holzbausätze aus dem Laden): zwei ebene Teile
  mit Schlitz halber Tiefe werden über Kreuz gesteckt.
- **Schlitzbreite = Materialstärke + Toleranz** (einstellbar, Standard +0,1 mm) –
  deshalb ist Papier-/Pappstärke ein Pflichtparameter.
- Vorschau zeigt die **Steck-Reihenfolge** als nummerierte Animation (Teil 1 → Teil 2 → …).
- Optionaler **3D-Druck-Rahmen**: ein gedruckter Rahmen/Sockel (STL-Export) hält das
  Papiermodell wie bei kaufbaren Bausätzen; das Programm erzeugt den Rahmen passend zur
  Umriss-Geometrie.

### M1b – Mechanik-Bausteine („Clips") & inverse Konstruktion
- **Mechanik-Bausteine**: fertige, anklippbare Papiermechaniken, die man auf die Karte
  setzt wie Werkzeuge – z. B. „V-Faltung hier, öffnet nach rechts mit 45°",
  „Drehscheibe 10 mm vom Rand", „Hebel, der Element X anhebt". Jeder Baustein erzeugt
  **automatisch seine Hilfs- und Faltlinien** an der gewählten Position; die Parameter
  (Winkel, Abstand vom Rand, Öffnungsrichtung) bleiben danach editierbar, und die
  3D-Vorschau zeigt sofort die Bewegung beim Auf-/Zuklappen.
- **Inverse Konstruktion (Königsdisziplin, späte Phase)**: der Nutzer wählt ein
  Ziel-3D-Objekt (z. B. „Haus"), das beim Aufklappen der Karte erscheinen soll –
  das Programm **berechnet selbstständig** die nötigen Faltlinien, Verbindungen und
  Klebestellen, unter der harten Bedingung: *zugeklappt muss alles flach sein*
  (Flachlegbarkeits-Prüfung). Start mit einer Bibliothek bekannter Lösungen
  (Origamic-Architecture-Haus, Box-Türme, Treppen), später generisch.
- **Ineinandergreifende Verschlüsse**: 2D-Teile, die sich gegenseitig mechanisch halten –
  z. B. Blütenblätter, die spiralförmig übereinandergreifen (Twist-Verschluss wie bei
  einer Faltschachtel): geschlossen halten sie sich ohne Kleber, ein Zug öffnet alle
  gleichzeitig. Der Generator berechnet Überlappung und Einschnitte automatisch.

### M3b – Mandala-Generator
- Radiale Symmetrie als Editor-Modus: man zeichnet **ein** Segment (Linien, Bögen,
  Schnitte), das Programm spiegelt/wiederholt es n-fach um das Zentrum (n = 4…32).
- Ergebnis als Schneide-Mandala (Plotter/Laser), als Faltschnitt (wie Scherenschnitt)
  oder als Blüten-Basis für M3.
- Passt direkt zum Ringraster: gleiche Mathematik, gleiche Werkzeuge.

### M6 – KI-Assistent
- **Bildgenerierung**: „Generiere eine rosa Blüte im Aquarell-Stil" → Bild landet direkt auf
  der gewählten Ebene/dem gewählten Teil.
- **Kantenerkennung**: das Programm erkennt die Kontur eines Bildes (z. B. Blüte freistellen)
  und macht daraus automatisch eine **Schnittlinie** – oder eine Umrandung mit einstellbarem
  Rand (z. B. 2 mm weißer Rand um das Motiv).
- **Konturen benennen**: erkannte Kanten kann der Nutzer zuordnen („das ist das Blatt",
  „das ist der Stiel") – daraus entstehen separate Teile.
- **MCP-Schnittstelle**: eine externe KI (z. B. Claude) steuert das komplette Programm –
  Details in [MCP-SCHNITTSTELLE.md](MCP-SCHNITTSTELLE.md).

## 4. Programmaufbau & Bedienoberfläche

### 4.1 Hauptlayout

```
┌──────────────────────────────────────────────────────────────────────┐
│ Menüleiste: Datei · Bearbeiten · Ansicht · Vorlagen · KI · Hilfe     │
├────────────┬────────────────────────────────────────┬────────────────┤
│ VORLAGEN & │            ARBEITSFLÄCHE               │ EIGENSCHAFTEN  │
│ BIBLIOTHEK │  ┌──────────────┬───────────────────┐  │                │
│ (scrollbar)│  │ 2D-Schnitt-  │   3D-Vorschau     │  │ · Parameter    │
│            │  │ muster       │   (drehbar)       │  │ · Material     │
│ · Pop-up   │  │ (Zoom/Pan)   │                   │  │ · Linien-Werk- │
│ · Schicht  │  │              │                   │  │   zeug         │
│ · Blume    │  │              │                   │  │ · Bild         │
│ · 3D-Modell│  │              │                   │  │ · Export       │
│ · Steckbau │  └──────────────┴───────────────────┘  │ (scrollbar)    │
│ · Eigene   │  ┌────────────────────────────────────┐│                │
│            │  │ ÖFFNUNGS-REGLER  zu ○────●───○ auf ││                │
│ ANLEITUNG  │  │ [Geschlossen] [50 %] [Offen] [▶]   ││                │
│ (Schritte) │  └────────────────────────────────────┘│                │
├────────────┴────────────────────────────────────────┴────────────────┤
│ Statusleiste: Maße · Teileanzahl · Papierbedarf · Warnungen          │
└──────────────────────────────────────────────────────────────────────┘
```

### 4.2 Menüstruktur

- **Datei**: Neu · Öffnen (.pfs) · Speichern · Speichern unter · Importieren (SVG, PNG/JPG, OBJ/STL) ·
  Exportieren (SVG, PDF, PNG, DXF, STL-Rahmen) · Drucken · Zuletzt geöffnet
- **Bearbeiten**: Rückgängig/Wiederholen (unbegrenzt) · Kopieren/Einfügen · Duplizieren ·
  Spiegeln · Gruppieren · Ausrichten/Verteilen · Alles auswählen
- **Ansicht**: 2D/3D/beides · Raster ein/aus + Rastergröße · Lineale · mm/cm/Zoll ·
  Zoom (25–800 %) · Explosionsansicht · Montage-Reihenfolge einblenden · Dunkel/Hell
- **Vorlagen**: Bibliothek durchsuchen · eigene Vorlage speichern · Vorlage aus Projekt erstellen
- **KI**: Bild generieren · Kontur erkennen · Bild in Ebenen zerlegen · Design-Vorschlag ·
  MCP-Server starten/stoppen · API-Schlüssel verwalten
- **Hilfe**: Interaktives Tutorial · Linien-Legende · Tastenkürzel · Über

### 4.3 Werkzeuge (Werkzeugleiste)

| Werkzeug | Funktion |
|---|---|
| Auswahl/Verschieben | Teile & Linien selektieren, verschieben, drehen, skalieren |
| Linie / Polylinie | Schnitt-, Berg-, Tal-, Rill-Linie zeichnen (Typ umschaltbar) |
| Formen | Rechteck, Kreis/Ellipse, Vieleck, Stern, Herz, Freihand-Pfad (Bezier) |
| Text | Text als Schnitt- oder Druckelement (Schriftart, Bogen-Text) |
| Bild | Bild platzieren, zuschneiden, Kontur erkennen, umranden |
| Klebelasche | Lasche an eine Kante anfügen (Breite/Winkel parametrisch) |
| Schlitz | Steckschlitz (nutzt automatisch Materialstärke) |
| Falt-Scharnier | Faltlinie als Scharnier definieren + Winkelbereich festlegen |
| Messen | Abstände/Winkel messen |

### 4.4 Bedienkonzept Scrollen & Zoomen (wichtig!)

Bekanntes Ärgernis aus anderen Programmen: *man will in einer Seitenleiste scrollen und
stattdessen zoomt/verschiebt sich die Zeichenfläche* – oder umgekehrt. Deshalb gilt:

1. **Seitenleisten (Bibliothek, Eigenschaften, Anleitung) scrollen immer normal** mit dem
   Mausrad – sie haben eigene Scrollbalken (`overflow-y: auto`), das Mausrad wird dort
   **niemals** von der Zeichenfläche abgefangen.
2. Auf der **Zeichenfläche**: Mausrad = Zoom auf Mausposition · mittlere Maustaste oder
   `Leertaste + Ziehen` = Verschieben (Pan) · `Strg + 0` = alles einpassen.
3. **Touch/Trackpad**: Zwei-Finger = Pan, Pinch = Zoom.
4. Die Zeichenfläche verhindert das „Durchscrollen" der ganzen Seite
   (`preventDefault` nur innerhalb des Canvas, `overscroll-behavior: contain`).
5. Panels sind einklappbar, damit auf kleinen Bildschirmen Platz bleibt.

## 5. Falt-Engine (das Herzstück)

### 5.1 Linientypen

| Typ | 2D-Darstellung | 3D-Bedeutung |
|---|---|---|
| `cut` | durchgezogen schwarz | trennt Material |
| `mountain` | strichpunktiert rot | Scharnier, faltet **nach vorne/oben** (Winkel 0…+180°) |
| `valley` | gestrichelt blau | Scharnier, faltet **nach hinten/unten** (Winkel 0…−180°) |
| `score` | gepunktet grau | Rille (kein Scharnier in der Simulation, nur Druckhilfe) |
| `perforation` | Strich-Lücke | Schnitt mit Stegen (zum Heraustrennen) |

### 5.2 Scharnier-Kinematik

- Das Modell ist ein **Baum aus starren Panels**: jedes Panel hängt über genau ein
  Scharnier (Faltlinie = Drehachse) an seinem Eltern-Panel.
- Der globale **Öffnungs-Parameter t ∈ [0, 1]** (der Schieberegler) treibt alle Scharniere an:
  jedes Scharnier hat `winkel(t)` – linear oder mit eigener Kurve (z. B. Blätter öffnen
  sich erst ab t = 0,5).
- **Abhängige Mechaniken** (z. B. V-Faltung: das Popup-Element wird von *beiden* Kartenhälften
  bewegt) werden **geometrisch gelöst**: die Engine berechnet die Lage des Elements aus der
  Bedingung „beide Panel-Kanten bleiben verbunden" (geschlossene Formel bei Symmetrie,
  sonst numerisch).
- **Kollisionsprüfung**: bei t = 0 (geschlossen) darf kein Punkt eines Popup-Elements aus der
  Kartenkontur ragen; die Engine warnt in der Statusleiste („Element ragt 4 mm über den Rand").

### 5.3 Materialstärke

- Pflichtparameter pro Projekt: **Papierstärke** (mm) und **Grammatur** (g/m²), z. B.
  Druckerpapier 80 g/0,1 mm · Tonkarton 220 g/0,3 mm · Fotokarton 300 g/0,45 mm · Pappe 1–2 mm.
- Auswirkungen:
  - **Schlitzbreite** bei Steckverbindungen = Stärke + Toleranz,
  - **Falz-Kompensation**: bei dickem Material verkürzt jede Faltung die Außenlage
    (≈ ½ Stärke pro Falz) – die Abwicklung wird automatisch korrigiert,
  - Warnung bei zu vielen Lagen übereinander („6 Lagen Fotokarton = 2,7 mm – Karte schließt
    nicht mehr flach").

## 6. Vorschau-System

1. **2D-Ansicht** = das Schnittmuster, exakt so wie es gedruckt wird (Linien-Legende,
   Teile-Nummern, Klebelaschen schraffiert).
2. **3D-Ansicht** = das gefaltete Ergebnis, frei drehbar (Orbit), mit:
   - **Öffnungs-Regler** 0–100 % + Schnellknöpfe **[Geschlossen] [Offen]** + **Abspielen** (Animation),
   - **Explosionsansicht** für Schichtkarten und Steckbausätze,
   - **Montage-Reihenfolge-Modus**: Teile erscheinen nacheinander in Einbaureihenfolge,
     jedes Teil zeigt seine Nummer – so sieht man *in welcher Reihenfolge* geklebt/gesteckt wird.
3. 2D und 3D sind **immer synchron**: Parameter ändern → beide Ansichten aktualisieren sofort.

## 7. Vorlagen-Bibliothek (parametrisch)

Jede Vorlage = Parametersatz + Generator (erzeugt 2D-Muster **und** 3D-Modell) + Anleitung.

| Vorlage | Wichtigste Parameter |
|---|---|
| V-Faltung-Karte | Kartenbreite/-höhe, V-Winkel, Elementgröße, Motiv (Form/Bild) |
| Box-Faltung-Karte | Stufenbreite/-tiefe/-höhe, Anzahl Stufen |
| Blüte (flach) | Blattanzahl, Blattform (spitz/rund/Herz), Innen-/Außenradius |
| **Schultüten-Blüte** | Kegel-Ø oben, Kegelhöhe, Blattanzahl, Blattlänge, Öffnungswinkel, Zugband ja/nein |
| Schichtkarte | Ebenenanzahl, Rahmengröße, Abstand pro Ebene, Ausschnittform |
| Würfel/Quader/Pyramide/Kegel | Kantenlängen, Laschenbreite |
| Haus | Grundfläche, Wandhöhe, Dachwinkel, Fenster/Türen |
| Steckbausatz-Tier (Phase 2) | Silhouette, Scheibenanzahl, Materialstärke |
| Pull-Tab-Mechanik | Hub, Führungslänge, verbundenes Element |

Eigene Projekte können **als Vorlage gespeichert** werden (mit eigenen Parametern).

## 8. KI-Integration

### 8.1 Bildgenerierung
- Eingabefeld im KI-Menü: Prompt + Stil-Voreinstellungen (Aquarell, Comic, Foto, Scherenschnitt).
- Anbieter austauschbar (OpenAI, Stability, lokale Modelle) – API-Schlüssel in den Einstellungen,
  **verschlüsselt lokal gespeichert, niemals in Projektdateien**.
- Generierte Bilder landen in der Projekt-Bibliothek und können jedem Teil/jeder Ebene
  zugewiesen werden.

### 8.2 Kantenerkennung & Kontur → Schnittlinie
- Pipeline: Bild → Freistellen (Segmentierung) → Kontur (Marching Squares) →
  Vereinfachung (Douglas-Peucker) → **glatter Bezier-Pfad als Schnittlinie**.
- Optionen: Rand hinzufügen (0–10 mm), Detailgrad, Löcher ignorieren ja/nein.
- Ergebnis ist editierbar (Punkte verschieben) und kann benannt werden („Blüte", „Blatt 1" …).

### 8.3 MCP-Schnittstelle (KI steuert das Programm)
- Das Programm läuft als **MCP-Server**: Tools wie `projekt_neu`, `vorlage_anwenden`,
  `parameter_setzen`, `vorschau_screenshot`, `export` – vollständige Spezifikation in
  [MCP-SCHNITTSTELLE.md](MCP-SCHNITTSTELLE.md).
- Damit kann man einer KI sagen: *„Mach mir eine A5-Popup-Karte, beim Aufklappen entfaltet
  sich eine rosa Blume mit 8 Blättern"* – die KI ruft die Tools auf, prüft per Screenshot
  die offene und geschlossene Position und exportiert das PDF.
- Wichtig: die KI benutzt **dieselben Funktionen wie der Mensch** – es gibt nur eine
  Programmlogik (Kern-Bibliothek), UI und MCP sind zwei Bedienwege darüber.

## 9. Material, Druck & Anleitung

### 9.1 Druck
- **Maßstab 1:1 garantiert**: Export/Druck in echten mm (SVG mit mm-Einheiten, PDF mit
  exakter Seitengröße). Auf jeder Seite ein **Kontrollquadrat 50 × 50 mm** („nach dem Druck
  nachmessen!") – schützt vor „an Seite anpassen"-Fehlern des Druckertreibers.
- Seitenformate: A4, A3, Letter; **Poster-Splitting**: große Teile werden automatisch auf
  mehrere Seiten verteilt, mit Überlappung + Passmarken zum Zusammenkleben.
- Automatisches **Nesting**: Teile platzsparend auf möglichst wenige Bögen verteilen.
- Druckmodi: *Nur Linien* (auf farbiges Papier drucken) · *Mit Motiv* (Bilder mitdrucken) ·
  *Spiegelverkehrt auf Rückseite* (damit keine Linien auf der Schauseite sichtbar sind).

### 9.2 Anleitung-Generator
Erzeugt automatisch aus dem Projekt:
1. **Teileliste**: Nummer, Name, Bogen-Nr., Material, Stückzahl.
2. **Schritt-für-Schritt**: „1. Alle durchgezogenen Linien schneiden. 2. Rote Linien nach
   vorne falten … 5. Lasche ③ an Fläche ③ kleben." – mit Mini-Bildern (3D-Renderings des
   jeweiligen Schritts aus dem Montage-Reihenfolge-Modus).
3. **Werkzeug-/Materialliste**: Schere/Cutter, Falzbein, Kleber, Papiersorten, Zugband …
4. Export als PDF (an das Schnittmuster angehängt) oder separates Dokument.

## 10. Dateiformate

| Richtung | Format | Zweck |
|---|---|---|
| Projekt | **.pfs** (JSON) | alles: Teile, Linien, Parameter, Bilder (eingebettet/verlinkt), Anleitungstexte – siehe [DATEIFORMAT.md](DATEIFORMAT.md) |
| Import | SVG | Formen/Pfade als Schnitt- oder Faltlinien |
| Import | PNG/JPG/WebP | Motive, mit Kantenerkennung |
| Import | OBJ/STL (Phase 2) | 3D-Modelle zum Abwickeln |
| Export | SVG | Schneideplotter (Cricut, Silhouette, Brother) – Linienfarben = Linientypen |
| Export | PDF | Drucken (1:1, mehrseitig, mit Anleitung) |
| Export | PNG | Vorschaubilder, Teilen |
| Export | DXF | Lasercutter |
| Export | STL | 3D-Druck-Rahmen/Sockel für Steckbausätze |

### 10.1 Schneidplotter & Laser (Hardware-Hinweis)

Für **Papier bis Fotokarton** ist ein **Schneidplotter** die beste (und sicherste) Wahl –
Laser verkohlen Papierkanten leicht und brauchen Abluft:

| Gerät | Typ | ca. Preis | Eignung |
|---|---|---|---|
| Silhouette Portrait 4 | Plotter A4 | ~180 € | ideal für Karten/Blüten, SVG-Import |
| Cricut Explore 4 / Joy Xtra | Plotter | 150–250 € | sehr einfach, eigene Software |
| Brother ScanNCut SDX | Plotter mit Scanner | ~300 € | schneidet auch ohne PC, scannt Vorlagen |
| xTool / Sculpfun Dioden-Laser | Laser | 250–500 € | nur mit Abluft/Aufsicht; für Pappe > 1 mm interessant |

Der SVG-Export des Programms kodiert Linientypen als Farben/Ebenen – genau das, was
Plotter-Software (Silhouette Studio, Cricut Design Space, LightBurn) zum Trennen von
„Schneiden" und „Falzen/Ritzen" erwartet. Plotter können Falzlinien mit halbem
Anpressdruck **rillen** statt schneiden (eigene Ebene `score`).

Autospeichern alle 2 Minuten in den Ordner `autosave/`, die letzten 10 Stände bleiben erhalten.

## 11. Ordnerstruktur

### 11.1 Repository (Entwicklung)

```
papierfalt-studio/
├── README.md
├── docs/            KONZEPT.md · AUFGABEN.md · MCP-SCHNITTSTELLE.md · DATEIFORMAT.md
├── app/             die Anwendung (HTML/CSS/JS, später Build-Setup)
│   ├── index.html
│   ├── css/
│   └── js/          app.js · templates.js · fold3d.js · (später: engine/, ui/, io/, ki/)
├── vorlagen/        mitgelieferte .pfs-Vorlagen
├── beispiele/       fertige Beispielprojekte
├── mcp-server/      der MCP-Server (Phase 1, Node.js)
└── tests/           automatische Tests (Geometrie, Abwicklung, Export)
```

### 11.2 Nutzerdaten (im Programm)

```
PapierFalt-Studio/   (Dokumente-Ordner des Nutzers)
├── projekte/        eigene .pfs-Dateien
├── vorlagen/        eigene Vorlagen
├── bilder/          importierte + KI-generierte Bilder
├── exporte/         PDF/SVG/…
└── autosave/
```

## 12. Technologie & Architektur

- **Phase 0–1: Web-App** (läuft im Browser, keine Installation): HTML/CSS/JavaScript,
  2D = SVG, 3D = **Three.js**. Vorteil: läuft überall, KI-Programmierung einfach,
  jede Änderung sofort testbar.
- **Kern-Bibliothek strikt getrennt von der UI** (`engine/`): Geometrie, Faltkinematik,
  Abwicklung, Export sind reine Funktionen ohne UI – dieselbe Bibliothek treibt UI, Tests
  **und** den MCP-Server an.
- **Phase 2+: Desktop-Verpackung** mit Tauri oder Electron (Dateisystem-Zugriff, lokale
  KI-Modelle, Offline-Bildgenerierung), MCP-Server als Node.js-Prozess.
- Kein Server-Zwang: alles läuft lokal; KI-Aufrufe gehen direkt vom Gerät zum gewählten Anbieter.

## 13. Roadmap

| Phase | Inhalt | Status |
|---|---|---|
| **0 – Prototyp** | 4 Vorlagen (V-Faltung, Blüte/Schultüte, Schichtkarte, Würfel), 2D-Muster, 3D-Faltvorschau mit Öffnungs-Regler, Linien zeichnen, Bild einfügen, Speichern/Laden, SVG-Export, 1:1-Druck | ✅ in `app/` enthalten |
| **1 – Editor & MCP** | vollwertiger Formen-Editor (Bezier), Klebelaschen-Werkzeug, Anleitung-Generator mit Bildern, PDF-Export, MCP-Server, Undo/Redo | geplant |
| **2 – KI & 3D** | Bildgenerierung, Kantenerkennung, Ebenen-Zerlegung, OBJ/STL-Import + automatische Abwicklung (vereinfachen in Dreiecke/Vierecke, Textur mit abwickeln), Nesting, Poster-Splitting, Mandala-Generator | geplant |
| **3 – Steckbau & Mechanik** | Steckbausatz-Generator (Silhouette → Scheiben), STL-Rahmen-Export, Montage-Animationen, Mechanik-Bausteine („Clips"), ineinandergreifende Verschlüsse, Plotter-/Laser-Profile | geplant |
| **4 – Inverse Konstruktion & Komfort** | Ziel-3D-Objekt → automatische Faltlinien mit Flachlegbarkeits-Prüfung, Vorlagen-Marktplatz/Teilen, Tutorials, Mehrsprachigkeit, Tablet-Optimierung | Ideen |

## 14. Worauf man achten muss (Stolperfallen)

1. **Druck-Maßhaltigkeit**: Druckertreiber skalieren gerne („an Seite anpassen"). Darum:
   Kontrollquadrat auf jeder Seite + Hinweis in der Anleitung.
2. **Kinematik ≠ Wunschdenken**: nicht jede Faltidee ist flach zusammenlegbar. Die Engine
   muss *ehrlich* rechnen und Kollisionen anzeigen, sonst bastelt man Ausschuss.
3. **Materialstärke wird unterschätzt**: ab 3–4 Lagen Karton schließt eine Karte nicht mehr
   flach; Schlitze ohne Toleranz klemmen. → Stärke ist Pflichtparameter, Warnungen einbauen.
4. **Scroll-/Zoom-Konflikte** (siehe 4.4) von Anfang an sauber lösen – das ist Bedienbarkeit Nr. 1.
5. **Browser-Grenzen**: große eingebettete Bilder blähen .pfs auf → Bilder komprimieren,
   ab bestimmter Größe verlinken statt einbetten; Autospeichern gegen Datenverlust.
6. **KI-Kosten & Schlüssel**: API-Schlüssel nie in Projektdateien speichern; Kosten-Anzeige
   vor jeder Generierung.
7. **Urheberrecht**: importierte/generierte Bilder – Hinweis auf Nutzungsrechte, besonders
   wenn später Vorlagen geteilt werden.
8. **Kinder-Tauglichkeit**: Anleitungen mit wenig Text, großen Bildern, Piktogrammen
   (Schere/Falz/Kleber).
9. **Einheiten**: intern **immer mm**; Zoll nur als Anzeige-Umrechnung – nie mischen.
10. **Ein Datenmodell für alles**: 2D-Muster, 3D-Vorschau, Export und Anleitung müssen aus
    *derselben* Datenquelle erzeugt werden, sonst laufen sie auseinander.
