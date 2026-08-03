#!/bin/bash
# ============================================================
# SessionStart-Hook fuer Claude Code im Web (Handy/Browser).
# Sorgt dafuer, dass die Tests (Playwright-Smoke-Test) sofort
# laufen koennen, ohne dass am Handy etwas getippt werden muss.
# Idempotent und nicht-interaktiv.
# ============================================================
set -euo pipefail

# Nur in der Remote-/Web-Umgebung ausfuehren (lokal nichts tun).
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "$CLAUDE_PROJECT_DIR"

# Node-Abhaengigkeiten (Playwright) installieren.
# Der Chromium-Browser ist in der Web-Umgebung schon vorinstalliert
# (/opt/pw-browsers), daher KEIN "playwright install" noetig.
npm install --no-audit --no-fund

echo "SessionStart-Hook fertig: Test-Abhaengigkeiten installiert."
