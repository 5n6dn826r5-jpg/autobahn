#!/bin/bash
# Bereitet die eingebetteten Frameworks im unsignierten Archiv auf die Signatur vor: bash tools/ios_huellen.sh <App.app>
# Googles Werbe-Frameworks sind statisch. Xcode ersetzt ihren Inhalt in der App durch eine leere Hülle, deren vorläufige
# Signatur nicht die richtige Kennung trägt (gemessen mit Xcode 27.2: „GoogleMobileAds“ statt „com.google.GoogleMobileAds“).
# Ohne Signatur beim Bauen bleibt sie stehen, und Apple lehnt den Upload ab (90035, „not properly signed“; ähnlich gemeldet in
# https://github.com/swiftlang/swift-build/issues/1663). Was schon eine Signatur trägt, bekommt hier eine saubere vorläufige;
# die echte setzt danach der Export. Unsignierte Frameworks (Capacitor, Cordova) bleiben, wie sie sind.
set -euo pipefail
wert() { sed -n 's/^Identifier=//p' <<< "$1"; }
for F in "$1"/Frameworks/*.framework; do
  N="$(basename "$F")"
  SOLL="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$F/Info.plist")"
  INFO="$(codesign -dv "$F" 2>&1 || true)"
  IST="$(wert "$INFO")"
  if [ -z "$IST" ]; then echo "$N: ohne Signatur, bleibt so"; continue; fi
  echo "$N: Kennung vorher $IST, erwartet $SOLL"
  codesign --force --sign - --timestamp=none "$F"
  INFO="$(codesign -dv "$F" 2>&1 || true)"
  IST="$(wert "$INFO")"
  [ "$IST" = "$SOLL" ] || { echo "FEHLER: $N hat die Kennung $IST"; exit 1; }
  ! grep -q 'linker-signed' <<< "$INFO" || { echo "FEHLER: $N trägt noch die vorläufige Linker-Signatur"; exit 1; }
  codesign --verify --strict "$F" || { echo "FEHLER: $N ist nicht sauber signiert"; exit 1; }
done
