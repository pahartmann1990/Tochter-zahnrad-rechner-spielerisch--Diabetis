# MEMORY_MANAGEMENT (0x1A) — Checkliste zum Abarbeiten

Zum Ausdrucken und Abhaken. Reihenfolge einhalten — sie ist nach
Wahrscheinlichkeit × Aufwand sortiert.

**Wichtigste Regel:** Immer nur **eine** Sache auf einmal ändern, dann testen.
Wenn du drei Dinge gleichzeitig änderst und es läuft, weißt du nicht, welche
davon es war.

---

## Schritt 0 — Skript laufen lassen (5 Min, automatisch)

- [ ] `Fix-MemoryManagement.ps1` per Rechtsklick → **„Mit PowerShell ausführen"**
- [ ] UAC-Abfrage mit „Ja" bestätigen (das Skript braucht Adminrechte)
- [ ] Warten, bis Notepad mit dem Report aufgeht
- [ ] Report durchlesen — dort stehen CPU, Board, RAM-Takt und die Bugcheck-Codes

Falls Windows die Ausführung blockiert, in einer **Administrator-PowerShell**:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\Fix-MemoryManagement.ps1
```

**Was du aus dem Report brauchst:**
- Abschnitt 4: aktueller RAM-Takt → verrät, ob XMP/EXPO aktiv ist
- Abschnitt 2: der Untercode in `0x0000001a (0x…, …)` → der erste Parameter

---

## Schritt 1 — XMP / EXPO deaktivieren ⭐ **wahrscheinlichste Ursache**

- [ ] PC neu starten, beim Booten ins BIOS (meist `Entf`, `F2` oder `F10`)
- [ ] Einstellung suchen — heißt je nach Hersteller anders:
      `XMP` (Intel/allgemein) · `EXPO` (AMD/AM5) · `DOCP` (ASUS/AMD) ·
      `A-XMP` (MSI) · `Memory Profile` (Gigabyte)
- [ ] Auf **Disabled** oder **Auto** stellen
- [ ] Zusätzlich für den Test deaktivieren, falls vorhanden:
      CPU-Overclocking, Curve Optimizer, PBO, Undervolting
- [ ] Speichern & Neustart (`F10`)
- [ ] **Einen ganzen Spieleabend testen** — nicht nur 10 Minuten

> Der RAM läuft danach langsamer (z. B. 2133/2666/3200 statt 3600 MHz).
> Für den Test völlig egal. Wir wollen wissen, ob er *stabil* wird.

**Ergebnis:**
- Keine Abstürze mehr → Ursache gefunden (RAM-Profil instabil). Weiter bei Schritt 1b.
- Weiterhin Abstürze → XMP war es nicht. Weiter bei Schritt 2.

### Schritt 1b — nur falls XMP-aus geholfen hat

Du willst die Geschwindigkeit ja zurück. In dieser Reihenfolge probieren,
jeweils einen Spieleabend testen:

- [ ] XMP/EXPO wieder an, aber **eine Stufe langsamer** (z. B. 3600 → 3200 MHz)
- [ ] Falls immer noch instabil: BIOS-Update einspielen (siehe Schritt 6)
- [ ] Falls immer noch instabil: RAM dauerhaft ohne XMP betreiben — unschön,
      aber stabil schlägt schnell

---

## Schritt 2 — RAM testen mit MemTest86 ⭐ **der eigentliche Beweis**

Die Windows-Speicherdiagnose (`mdsched.exe`) ist ein netter Schnelltest, findet
aber viele Fehler nicht. Für ein belastbares Ergebnis:

- [ ] MemTest86 (Free Edition) von **memtest86.com** herunterladen
- [ ] Mit dem mitgelieferten Tool einen **USB-Stick** erstellen (Stick wird gelöscht!)
- [ ] Im BIOS Secure Boot ggf. temporär deaktivieren
- [ ] Vom USB-Stick booten
- [ ] **Mindestens 4 komplette Durchläufe** — am besten über Nacht laufen lassen

**Bewertung:** Schon **ein einziger** Fehler ist einer zu viel. Kein „das war
nur ein Ausreißer".

- Fehler gefunden → Schritt 3 (welcher Riegel?)
- 4 Durchläufe fehlerfrei → RAM-Riegel selbst sind wahrscheinlich okay,
  weiter bei Schritt 4/5

---

## Schritt 3 — Riegel einzeln testen (nur bei Fehlern in Schritt 2)

Vorher: **PC ausschalten, Netzstecker ziehen**, Netzteilschalter auf 0,
Gehäuse öffnen, sich an blankem Metall entladen.

Bei 2 Riegeln:
- [ ] Nur Riegel A einsetzen (in den vom Handbuch empfohlenen Slot, meist A2/DIMM2) → MemTest, 2+ Durchläufe
- [ ] Nur Riegel B, **gleicher Slot** → MemTest, 2+ Durchläufe

Bei 4 Riegeln ist dieser Test besonders wichtig — vier DIMMs belasten den
Speichercontroller deutlich stärker als zwei.

**Auswertung:**
- Nur ein Riegel wirft Fehler → dieser Riegel ist defekt → RMA/Garantie
- Beide Riegel einzeln sauber, zusammen fehlerhaft → Slot- oder
  Speichercontroller-Problem → Schritt 4
- Beide fehlerhaft → eher Board/CPU/Spannung → Schritt 4 und 6

---

## Schritt 4 — Kontakt und Sitz prüfen

- [ ] PC stromlos (Stecker ziehen!), Gehäuse offen
- [ ] Alle RAM-Riegel herausnehmen (Clips an beiden Seiten wegdrücken)
- [ ] Kontakte ansehen: Staub, Verfärbung, Fingerabdrücke?
- [ ] Kontakte ggf. mit **Isopropylalkohol** und fusselfreiem Tuch reinigen
- [ ] Riegel in die **im Handbuch angegebenen Slots** stecken —
      bei 2 Riegeln meist **A2 + B2** (also Slot 2 und 4 von der CPU aus),
      **nicht** einfach die ersten beiden
- [ ] Fest eindrücken, bis beide Clips hörbar einrasten

Das Handbuch-Detail wird oft übersehen und ist eine erstaunlich häufige Ursache.

---

## Schritt 5 — Grafiktreiber sauber neu installieren

Weil der Absturz **unter Spielelast** auftrat, ist der Grafiktreiber ein
ernstzunehmender Kandidat — nicht nur eine Randnotiz.

- [ ] Aktuellen Treiber herunterladen (NVIDIA / AMD / Intel), **noch nicht installieren**
- [ ] **DDU** (Display Driver Uninstaller) von wagnardsoft.com herunterladen
- [ ] Netzwerk trennen (damit Windows nicht dazwischenfunkt)
- [ ] Windows im **abgesicherten Modus** starten
- [ ] DDU ausführen → „Clean and restart"
- [ ] Nach dem Neustart den vorher geladenen Treiber installieren
- [ ] Spieleabend testen

---

## Schritt 6 — BIOS-Update

Speichercontroller-Kompatibilität wird häufig per BIOS-Update repariert,
besonders bei AM5 und bei Boards mit 4 DIMM-Slots.

- [ ] Aktuelle BIOS-Version aus dem Report (Abschnitt 3) notieren
- [ ] Auf der Herstellerseite die Board-Modellseite öffnen (exaktes Modell!)
- [ ] Changelog lesen — Stichworte „memory compatibility", „memory stability", „AGESA"
- [ ] Nur updaten, wenn es neuere Versionen gibt
- [ ] **Während des Updates den PC nicht ausschalten**
- [ ] Nach dem Update: BIOS-Einstellungen zurücksetzen (Load Optimized Defaults)

---

## Schritt 7 — Speicherspannungen (nur wenn 1–6 nichts gebracht haben)

Hier wird es fortgeschritten. Nur in kleinen Schritten und nur, wenn du dich
sicher fühlst.

**AMD AM4/AM5:** `SoC Voltage` / `VDDSOC` — bei AM5 aus Sicherheitsgründen
**nicht über 1,30 V**. Manche Boards setzen zu hohe Werte automatisch; auf
1,20–1,25 V fixieren kann helfen.

**Intel:** `VCCSA` (System Agent) — leichte Erhöhung in 0,02-V-Schritten kann
Speichercontroller-Instabilität beheben.

- [ ] Immer nur einen Wert um eine Stufe ändern
- [ ] Nach jeder Änderung MemTest86 + Spieleabend

---

## Schritt 8 — Driver Verifier (letztes Mittel, mit Vorsicht)

Findet Treiber, die fremden Speicher beschädigen. **Kann eine Boot-Schleife
auslösen** — deshalb bewusst nicht im Skript automatisiert.

**Vorher zwingend:**
- [ ] Einen Systemwiederherstellungspunkt anlegen
- [ ] Sicherstellen, dass du ins abgesicherte Modus kommst
      (`msconfig` kennen, oder Windows-Installationsstick bereitlegen)

Aktivieren (Admin-Eingabeaufforderung):
```
verifier /standard /all
```
Neu starten, normal arbeiten/spielen. Bei einem Bluescreen nennt der Dump
meist direkt den schuldigen Treiber.

**Wieder abschalten — unbedingt nach spätestens 48 Stunden:**
```
verifier /reset
```
Falls der PC nicht mehr startet: abgesicherter Modus → `verifier /reset` → Neustart.

---

## Dump selbst auswerten (optional, sehr aufschlussreich)

- [ ] **WinDbg** aus dem Microsoft Store installieren
- [ ] Eine `.dmp`-Datei aus dem Ordner `Dumps` öffnen (File → Open dump file)
- [ ] Unten eingeben: `!analyze -v` + Enter
- [ ] Auf diese Zeilen achten:
      - `Arg1:` → der **Untercode**
      - `IMAGE_NAME` / `MODULE_NAME` → oft ein konkreter Treiber
      - `FAILURE_BUCKET_ID`

### Häufige Untercodes bei MEMORY_MANAGEMENT

| Untercode | Bedeutung | Deutet meist auf |
|---|---|---|
| `0x41284` | Inkonsistenz in der Auslagerungsdatei (PFN) | Pagefile/SSD, seltener RAM |
| `0x41790` | Beschädigter Page-Frame-Descriptor | RAM |
| `0x41792` | Beschädigter PTE | RAM |
| `0x1235` | Ungültige Speicheranforderung | Treiber |
| `0x3F` | Kein Platz mehr im System-PTE-Bereich | Treiber-Leck |
| `0x5003` | Zu viele geänderte, nicht geschriebene Seiten | Pagefile/Datenträger |
| `0x61941` | Beschädigter PTE | RAM |

Kein Untercode ist ein Beweis für sich — aber die RAM-lastigen (`0x41790`,
`0x41792`, `0x61941`) stützen den Verdacht aus Schritt 1–3 deutlich.

---

## Was du jetzt **nicht** tun solltest

- ❌ Einfach neu starten, Spiel aufmachen und hoffen
- ❌ Alle Schritte gleichzeitig abarbeiten (dann weißt du nicht, was geholfen hat)
- ❌ Wichtige Daten schreiben, solange der RAM-Verdacht ungeklärt ist —
      fehlerhafter RAM schreibt irgendwann auch **falsche Daten in Dateien**,
      und das merkst du erst viel später

**Erst ein Backup, dann testen.** Das ist die einzige Maßnahme, die dich
absichert, falls es doch der RAM ist.
