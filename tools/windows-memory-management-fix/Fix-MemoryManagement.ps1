#requires -Version 5.1
<#
.SYNOPSIS
    Automatische Diagnose und Reparatur fuer den Bluescreen MEMORY_MANAGEMENT (0x1A).

.DESCRIPTION
    Dieses Skript erledigt ALLE Schritte, die sich unter Windows automatisieren lassen:
      1. Sammelt die Absturz-Dumps (Minidumps + MEMORY.DMP).
      2. Liest die genauen Bugcheck-Codes (inkl. Untercode) aus dem Eventlog.
      3. Erstellt ein vollstaendiges Hardware-Inventar (CPU, Board, BIOS, RAM-Riegel, GPU, SSD).
      4. Vergleicht die aktuelle RAM-Taktung mit der aufgedruckten (XMP/EXPO-Hinweis).
      5. Prueft die SSD/HDD-Gesundheit (SMART / Reliability Counter).
      6. Repariert beschaedigte Windows-Systemdateien (SFC + DISM).
      7. Plant eine Datentraegerpruefung (chkdsk) fuer den naechsten Neustart.
      8. Schreibt einen lesbaren Gesamt-Report in einen Ordner auf dem Desktop.

    Was das Skript BEWUSST NICHT tut (weil gefaehrlich oder nur physisch moeglich):
      - BIOS-Einstellungen aendern (XMP/EXPO), RAM neu einsetzen, MemTest86 starten.
      - Driver Verifier aktivieren (kann Boot-Schleifen ausloesen -> nur manuell, siehe Checkliste).

.PARAMETER SkipRepair
    Ueberspringt SFC/DISM (nur Diagnose, keine Reparatur).

.PARAMETER ScheduleChkdsk
    Plant chkdsk /scan fuer das Systemlaufwerk beim naechsten Neustart.

.PARAMETER RunMemoryDiagnostic
    Startet am Ende die Windows-Speicherdiagnose (erfordert sofortigen Neustart!).

.EXAMPLE
    Rechtsklick auf die Datei -> "Mit PowerShell ausfuehren"
    ODER in einer Administrator-PowerShell:
        Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
        .\Fix-MemoryManagement.ps1
#>

[CmdletBinding()]
param(
    [switch]$SkipRepair,
    [switch]$ScheduleChkdsk,
    [switch]$RunMemoryDiagnostic
)

# ---------------------------------------------------------------------------
# 0) Als Administrator neu starten, falls noetig
# ---------------------------------------------------------------------------
$principal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    Write-Host "Skript benoetigt Administrator-Rechte. Starte neu mit Rechte-Anhebung..." -ForegroundColor Yellow
    $argList = @('-NoProfile','-ExecutionPolicy','Bypass','-File',"`"$PSCommandPath`"")
    if ($SkipRepair)          { $argList += '-SkipRepair' }
    if ($ScheduleChkdsk)      { $argList += '-ScheduleChkdsk' }
    if ($RunMemoryDiagnostic) { $argList += '-RunMemoryDiagnostic' }
    Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $argList
    return
}

$ErrorActionPreference = 'Continue'

# ---------------------------------------------------------------------------
# Ausgabeordner + Logging
# ---------------------------------------------------------------------------
$stamp     = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$desktop   = [Environment]::GetFolderPath('Desktop')
$outDir    = Join-Path $desktop "MEMORY_MANAGEMENT_Diagnose_$stamp"
$dumpDir   = Join-Path $outDir 'Dumps'
$report    = Join-Path $outDir 'REPORT.txt'
New-Item -ItemType Directory -Path $outDir  -Force | Out-Null
New-Item -ItemType Directory -Path $dumpDir -Force | Out-Null

function Write-Section {
    param([string]$Title)
    $line = ('=' * 74)
    Add-Content -Path $report -Value "`r`n$line`r`n  $Title`r`n$line"
    Write-Host "`n>> $Title" -ForegroundColor Cyan
}
function Log {
    param([string]$Text)
    Add-Content -Path $report -Value $Text
    Write-Host $Text
}

Add-Content -Path $report -Value "MEMORY_MANAGEMENT (0x1A) - Diagnose-Report"
Add-Content -Path $report -Value ("Erstellt: {0}" -f (Get-Date))
Add-Content -Path $report -Value ("Computer: {0}" -f $env:COMPUTERNAME)

# ---------------------------------------------------------------------------
# 1) Absturz-Dumps sammeln
# ---------------------------------------------------------------------------
Write-Section "1) Absturz-Dumps sammeln"
$miniPath = Join-Path $env:SystemRoot 'Minidump'
$fullPath = Join-Path $env:SystemRoot 'MEMORY.DMP'
$foundDumps = 0

if (Test-Path $miniPath) {
    $minis = Get-ChildItem -Path $miniPath -Filter '*.dmp' -ErrorAction SilentlyContinue |
             Sort-Object LastWriteTime -Descending
    if ($minis) {
        foreach ($m in $minis) {
            Copy-Item $m.FullName -Destination $dumpDir -Force -ErrorAction SilentlyContinue
            Log ("  Minidump: {0}  ({1:yyyy-MM-dd HH:mm}, {2} KB)" -f $m.Name, $m.LastWriteTime, [int]($m.Length/1KB))
            $foundDumps++
        }
    } else {
        Log "  Keine Minidumps in $miniPath gefunden."
    }
} else {
    Log "  Ordner $miniPath existiert nicht (evtl. sind Minidumps deaktiviert)."
}

if (Test-Path $fullPath) {
    $f = Get-Item $fullPath
    Log ("  Vollstaendiger Dump vorhanden: MEMORY.DMP ({0:yyyy-MM-dd HH:mm}, {1} MB) - wegen Groesse NICHT kopiert." -f $f.LastWriteTime, [int]($f.Length/1MB))
}
Log ("  -> {0} Minidump(s) nach '{1}' kopiert." -f $foundDumps, $dumpDir)

# Sicherstellen, dass kuenftige Abstuerze einen kleinen Dump schreiben
Write-Section "1b) Dump-Aufzeichnung fuer kuenftige Abstuerze aktivieren"
try {
    $cc = 'HKLM:\SYSTEM\CurrentControlSet\Control\CrashControl'
    Set-ItemProperty -Path $cc -Name 'CrashDumpEnabled' -Value 7 -Type DWord -ErrorAction Stop   # 7 = Automatic memory dump
    Set-ItemProperty -Path $cc -Name 'AlwaysKeepMemoryDump' -Value 1 -Type DWord -ErrorAction SilentlyContinue
    Log "  OK - Automatischer Speicherabbild-Modus aktiviert. Kuenftige Bluescreens erzeugen einen Dump."
} catch {
    Log "  Warnung: Konnte Dump-Einstellung nicht setzen: $($_.Exception.Message)"
}

# ---------------------------------------------------------------------------
# 2) Bugcheck-Codes aus dem Eventlog lesen
# ---------------------------------------------------------------------------
Write-Section "2) Bugcheck-Codes aus dem Eventlog (letzte 30 Tage)"
$since = (Get-Date).AddDays(-30)

# BugCheck-Meldung (enthaelt den genauen Code inkl. Parameter/Untercode)
try {
    $bugchecks = Get-WinEvent -FilterHashtable @{ LogName='System'; Id=1001; StartTime=$since } -ErrorAction SilentlyContinue |
                 Where-Object { $_.ProviderName -like '*WER-SystemErrorReporting*' -or $_.Message -match 'bugcheck' }
    if ($bugchecks) {
        foreach ($b in $bugchecks) {
            Log ("  [{0:yyyy-MM-dd HH:mm}] {1}" -f $b.TimeCreated, ($b.Message -replace '\s+',' ').Trim())
        }
        Log ""
        Log "  HINWEIS: In der Klammer '(0x0000001a (0x..., 0x..., 0x..., 0x...))' ist der erste"
        Log "  Parameter der UNTERCODE. Er sagt, WARUM MEMORY_MANAGEMENT ausgeloest wurde."
    } else {
        Log "  Keine BugCheck-Ereignisse (ID 1001) in den letzten 30 Tagen gefunden."
    }
} catch {
    Log "  Fehler beim Lesen der BugCheck-Ereignisse: $($_.Exception.Message)"
}

# Unerwartete Neustarts (Kernel-Power 41)
try {
    $kp = Get-WinEvent -FilterHashtable @{ LogName='System'; Id=41; StartTime=$since } -ErrorAction SilentlyContinue
    if ($kp) {
        Log ""
        Log ("  Unerwartete Neustarts / Abstuerze (Kernel-Power 41): {0}" -f $kp.Count)
        foreach ($k in ($kp | Select-Object -First 10)) {
            Log ("    [{0:yyyy-MM-dd HH:mm}]" -f $k.TimeCreated)
        }
    }
} catch { }

# ---------------------------------------------------------------------------
# 3) Hardware-Inventar
# ---------------------------------------------------------------------------
Write-Section "3) Hardware-Inventar"

$cpu   = Get-CimInstance Win32_Processor        -ErrorAction SilentlyContinue
$board = Get-CimInstance Win32_BaseBoard         -ErrorAction SilentlyContinue
$bios  = Get-CimInstance Win32_BIOS              -ErrorAction SilentlyContinue
$os    = Get-CimInstance Win32_OperatingSystem   -ErrorAction SilentlyContinue

if ($cpu)   { Log ("  CPU:        {0}" -f ($cpu.Name -join ', ').Trim()) }
if ($board) { Log ("  Mainboard:  {0} {1}" -f $board.Manufacturer, $board.Product) }
if ($bios)  { Log ("  BIOS:       {0} Version {1} ({2})" -f $bios.Manufacturer, $bios.SMBIOSBIOSVersion, $bios.ReleaseDate) }
if ($os)    { Log ("  Windows:    {0} (Build {1})" -f $os.Caption, $os.BuildNumber) }

# ---------------------------------------------------------------------------
# 4) RAM-Riegel im Detail + XMP/EXPO-Hinweis
# ---------------------------------------------------------------------------
Write-Section "4) Arbeitsspeicher (RAM) im Detail"
$dimms = Get-CimInstance Win32_PhysicalMemory -ErrorAction SilentlyContinue
if ($dimms) {
    $totalGB = 0
    $i = 0
    foreach ($d in $dimms) {
        $i++
        $sizeGB   = [math]::Round($d.Capacity/1GB, 0)
        $totalGB += $sizeGB
        $configMHz = $d.ConfiguredClockSpeed
        Log ("  Riegel $i:")
        Log ("    Slot:          {0}" -f $d.DeviceLocator)
        Log ("    Groesse:       {0} GB" -f $sizeGB)
        Log ("    Hersteller:    {0}" -f "$($d.Manufacturer)".Trim())
        Log ("    Teilenummer:   {0}" -f "$($d.PartNumber)".Trim())
        Log ("    Aktueller Takt:{0} MHz (ConfiguredClockSpeed)" -f $configMHz)
        Log ("    Max. Takt:     {0} MHz (Speed / SPD)" -f $d.Speed)
    }
    Log ""
    Log ("  Gesamt: {0} Riegel, {1} GB" -f $dimms.Count, $totalGB)
    Log ""

    # XMP/EXPO-Einschaetzung
    $cfg = ($dimms | Select-Object -First 1).ConfiguredClockSpeed
    $spd = ($dimms | Select-Object -First 1).Speed
    if ($cfg -and $spd -and $cfg -gt 3200) {
        Log "  >> HINWEIS: Der RAM laeuft mit $cfg MHz - das ist ueber JEDEC-Standard."
        Log "     Sehr wahrscheinlich ist XMP/EXPO aktiv. FUER DEN STABILITAETS-TEST"
        Log "     im BIOS XMP/EXPO auf 'Disabled/Auto' stellen (siehe Checkliste, Schritt 1)."
    } elseif ($cfg -and $cfg -le 3200) {
        Log "  >> RAM laeuft mit $cfg MHz (JEDEC-nah). XMP/EXPO ist evtl. AUS - trotzdem im BIOS pruefen."
    }
    if ($dimms.Count -ge 4) {
        Log "  >> 4 Riegel belasten den Speichercontroller staerker. Einzeltest gemaess Checkliste besonders wichtig."
    }
} else {
    Log "  Konnte RAM-Module nicht auslesen."
}

# ---------------------------------------------------------------------------
# 5) GPU + Treiber
# ---------------------------------------------------------------------------
Write-Section "5) Grafikkarte + Treiber (relevant, weil Absturz unter Spielelast)"
$gpus = Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue
if ($gpus) {
    foreach ($g in $gpus) {
        $drvDate = try { [Management.ManagementDateTimeConverter]::ToDateTime($g.DriverDate) } catch { $null }
        Log ("  GPU:            {0}" -f $g.Name)
        Log ("    Treiberversion:{0}" -f $g.DriverVersion)
        if ($drvDate) { Log ("    Treiberdatum:  {0:yyyy-MM-dd}" -f $drvDate) }
        Log ("    VRAM:          {0} MB (laut WMI)" -f [int]($g.AdapterRAM/1MB))
    }
    Log ""
    Log "  >> Empfehlung: Grafiktreiber mit DDU sauber entfernen und neu installieren (Checkliste, Schritt 5)."
} else {
    Log "  Keine GPU-Informationen gefunden."
}

# ---------------------------------------------------------------------------
# 6) Datentraeger-Gesundheit (SMART / Reliability)
# ---------------------------------------------------------------------------
Write-Section "6) Datentraeger-Gesundheit"
try {
    $disks = Get-PhysicalDisk -ErrorAction SilentlyContinue
    if ($disks) {
        foreach ($pd in $disks) {
            Log ("  Disk: {0} | MediaType: {1} | Health: {2} | OperationalStatus: {3}" -f `
                 $pd.FriendlyName, $pd.MediaType, $pd.HealthStatus, ($pd.OperationalStatus -join ','))
            $rc = $pd | Get-StorageReliabilityCounter -ErrorAction SilentlyContinue
            if ($rc) {
                Log ("    Temperatur: {0} C | Wear: {1} | ReadErrorsTotal: {2} | Power-On Hours: {3}" -f `
                     $rc.Temperature, $rc.Wear, $rc.ReadErrorsTotal, $rc.PowerOnHours)
            }
        }
    } else {
        Log "  Get-PhysicalDisk lieferte keine Ergebnisse."
    }
} catch {
    Log "  Datentraeger-Pruefung nicht moeglich: $($_.Exception.Message)"
}

# Pagefile-Konfiguration
try {
    $pf = Get-CimInstance Win32_PageFileUsage -ErrorAction SilentlyContinue
    if ($pf) { foreach ($p in $pf) { Log ("  Auslagerungsdatei: {0} ({1} MB aktuell)" -f $p.Name, $p.CurrentUsage) } }
} catch { }

# ---------------------------------------------------------------------------
# 7) Windows-Systemdateien reparieren (SFC + DISM)
# ---------------------------------------------------------------------------
if (-not $SkipRepair) {
    Write-Section "7) Windows-Systemdateien pruefen und reparieren"
    Log "  Starte DISM /RestoreHealth ... (kann einige Minuten dauern)"
    $dismLog = Join-Path $outDir 'DISM.log'
    try {
        DISM.exe /Online /Cleanup-Image /RestoreHealth 2>&1 | Tee-Object -FilePath $dismLog | Out-Null
        Log "  DISM abgeschlossen (Exitcode $LASTEXITCODE). Log: $dismLog"
    } catch {
        Log "  DISM-Fehler: $($_.Exception.Message)"
    }

    Log "  Starte SFC /scannow ... (kann einige Minuten dauern)"
    $sfcLog = Join-Path $outDir 'SFC.log'
    try {
        sfc.exe /scannow 2>&1 | Tee-Object -FilePath $sfcLog | Out-Null
        Log "  SFC abgeschlossen (Exitcode $LASTEXITCODE). Log: $sfcLog"
    } catch {
        Log "  SFC-Fehler: $($_.Exception.Message)"
    }
} else {
    Write-Section "7) Windows-Systemdateien reparieren - UEBERSPRUNGEN (-SkipRepair)"
}

# ---------------------------------------------------------------------------
# 8) chkdsk optional planen
# ---------------------------------------------------------------------------
Write-Section "8) Datentraegerpruefung (chkdsk)"
if ($ScheduleChkdsk) {
    Log "  Fuehre 'chkdsk $($env:SystemDrive) /scan' aus (online, kein Neustart noetig) ..."
    $chkLog = Join-Path $outDir 'CHKDSK.log'
    try {
        chkdsk.exe $env:SystemDrive /scan 2>&1 | Tee-Object -FilePath $chkLog | Out-Null
        Log "  chkdsk abgeschlossen. Log: $chkLog"
        Log "  Bei gefundenen Fehlern anschliessend manuell: chkdsk $($env:SystemDrive) /f /r (braucht Neustart)."
    } catch {
        Log "  chkdsk-Fehler: $($_.Exception.Message)"
    }
} else {
    Log "  Uebersprungen. Zum Aktivieren das Skript mit -ScheduleChkdsk starten."
}

# ---------------------------------------------------------------------------
# 9) Abschluss
# ---------------------------------------------------------------------------
Write-Section "FERTIG"
Log "  Report gespeichert unter:"
Log "    $report"
Log "  Kopierte Dumps unter:"
Log "    $dumpDir"
Log ""
Log "  NAECHSTE SCHRITTE (nur du physisch, siehe Checkliste.md):"
Log "    1. BIOS: XMP/EXPO auf Disabled/Auto -> Spieleabend testen."
Log "    2. Wenn weiter Abstuerze: MemTest86 per USB, mehrere Durchlaeufe."
Log "    3. Bei mehreren Riegeln: einzeln testen."
Log "    4. Grafiktreiber mit DDU neu installieren."
Log ""
Log "  Die .dmp-Dateien im Ordner 'Dumps' kannst du dem Support/Chat geben,"
Log "  ODER selbst mit WinDbg oeffnen und '!analyze -v' eingeben."

# Report anzeigen
Start-Process notepad.exe $report

if ($RunMemoryDiagnostic) {
    Write-Host "`nStarte Windows-Speicherdiagnose - der PC startet dafuer NEU!" -ForegroundColor Yellow
    Start-Sleep -Seconds 3
    mdsched.exe
}

Write-Host "`nAlles erledigt. Report wurde in Notepad geoeffnet." -ForegroundColor Green
