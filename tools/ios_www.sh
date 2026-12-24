#!/bin/sh
# Kopiert das Spiel in die iPhone-App (ios-app/www). Nur was das Spiel zur Laufzeit lädt.
# Danach prüft tools/dateiliste.py, ob alles da ist, was index.html, die Importe und die Stylesheets nennen – fehlt etwas, bricht der Bau ab.
# Aufruf: sh tools/ios_www.sh [Zielordner]
set -e
cd "$(dirname "$0")/.."
ZIEL="${1:-ios-app/www}"
rm -rf "$ZIEL" && mkdir -p "$ZIEL"
cp index.html ./*.css manifest.webmanifest "$ZIEL/"
for d in src assets sounds models fonts vendor data icons brand; do cp -R "$d" "$ZIEL/"; done
PY=""
for p in python3 python; do if "$p" -c "" >/dev/null 2>&1; then PY="$p"; break; fi; done
[ -n "$PY" ] || { echo "Python fehlt: Vollständigkeit nicht geprüft" >&2; exit 1; }
"$PY" -B tools/dateiliste.py --ordner "$ZIEL"
echo "www: $(du -sh "$ZIEL" | cut -f1)"
