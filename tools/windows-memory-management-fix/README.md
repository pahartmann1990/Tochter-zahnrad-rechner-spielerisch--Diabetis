# Bluescreen MEMORY_MANAGEMENT (0x1A) — Diagnose- und Reparatur-Paket

Werkzeuge zur Ursachensuche bei wiederholten Bluescreens mit dem Stillstandcode
`MEMORY_MANAGEMENT` (Windows-Bugcheck `0x0000001A`), insbesondere wenn die
Abstürze unter Spielelast auftreten.

## Inhalt

| Datei | Zweck |
|---|---|
| `Fix-MemoryManagement.ps1` | Erledigt automatisch alles, was Windows-seitig automatisierbar ist |
| `CHECKLISTE.md` | Schritt-für-Schritt-Anleitung für BIOS und Hardware — zum Abhaken |

## Schnellstart

1. Beide Dateien auf den betroffenen Windows-PC kopieren
2. Rechtsklick auf `Fix-MemoryManagement.ps1` → **„Mit PowerShell ausführen"**
3. UAC-Abfrage mit „Ja" bestätigen
4. Warten — am Ende öffnet sich der Report in Notepad
5. Danach `CHECKLISTE.md` ab Schritt 1 abarbeiten

Falls Windows die Ausführung blockiert, in einer **Administrator-PowerShell**
im Ordner der Datei:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\Fix-MemoryManagement.ps1
```

### Optionale Schalter

```powershell
.\Fix-MemoryManagement.ps1 -SkipRepair            # nur Diagnose, kein SFC/DISM
.\Fix-MemoryManagement.ps1 -ScheduleChkdsk        # zusätzlich Datenträgerprüfung
.\Fix-MemoryManagement.ps1 -RunMemoryDiagnostic   # startet mdsched (Neustart!)
```

## Was das Skript automatisch erledigt

1. Kopiert alle Absturz-Dumps aus `C:\Windows\Minidump` in einen Report-Ordner
2. Aktiviert die Dump-Aufzeichnung, damit künftige Abstürze auswertbar sind
3. Liest die Bugcheck-Codes inklusive **Untercode** aus dem Eventlog
4. Erstellt ein Hardware-Inventar: CPU, Mainboard, BIOS-Version, GPU, Windows-Build
5. Listet jeden RAM-Riegel einzeln auf: Slot, Größe, Hersteller, Teilenummer,
   aktueller Takt gegen SPD-Takt → daraus die Einschätzung, ob **XMP/EXPO aktiv** ist
6. Prüft die Datenträger-Gesundheit (SMART / Reliability Counter) und das Pagefile
7. Repariert beschädigte Windows-Systemdateien mit **DISM** und **SFC**
8. Schreibt alles in `REPORT.txt` auf dem Desktop

## Was das Skript bewusst NICHT tut

- **BIOS-Einstellungen ändern** (XMP/EXPO, Spannungen) — von Windows aus nicht
  möglich und auch nicht wünschenswert
- **Driver Verifier aktivieren** — kann eine Boot-Schleife auslösen. Steht als
  Schritt 8 in der Checkliste, damit du vorher einen Wiederherstellungspunkt anlegst
- **RAM-Riegel prüfen oder umstecken** — physische Handarbeit
- **MemTest86 ausführen** — läuft vor Windows, braucht einen USB-Stick

## Ergebnisordner

Auf dem Desktop entsteht:

```
MEMORY_MANAGEMENT_Diagnose_JJJJ-MM-TT_HH-MM-SS\
├── REPORT.txt      ← Gesamtbericht, in Notepad geöffnet
├── DISM.log
├── SFC.log
└── Dumps\
    └── 080826-12345-01.dmp   ← die Absturz-Dumps
```

## Dump auswerten

Die `.dmp`-Dateien sind Binärdateien und lassen sich nicht als Text lesen.
Zum Auswerten:

1. **WinDbg** aus dem Microsoft Store installieren
2. `.dmp`-Datei öffnen (File → Open dump file)
3. Unten eingeben: `!analyze -v`
4. Den **Textoutput** kopieren — den kann man dann gemeinsam durchgehen

Wichtig sind `Arg1:` (der Untercode) und `IMAGE_NAME` (oft ein konkreter Treiber).
Eine Tabelle der häufigen Untercodes steht in `CHECKLISTE.md`.

## Getestet mit

PowerShell 5.1 und 7.x unter Windows 10 und Windows 11. Adminrechte sind
erforderlich; das Skript fordert sie bei Bedarf selbst an.
