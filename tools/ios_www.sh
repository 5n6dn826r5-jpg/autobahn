#!/bin/sh
# Kopiert das Spiel in die iPhone-App (ios-app/www). Nur was das Spiel zur Laufzeit lädt.
set -e
cd "$(dirname "$0")/.."
rm -rf ios-app/www && mkdir -p ios-app/www
cp index.html style.css manifest.webmanifest ios-app/www/
for d in src assets sounds models fonts vendor data icons brand; do cp -R "$d" ios-app/www/; done
echo "www: $(du -sh ios-app/www | cut -f1)"
