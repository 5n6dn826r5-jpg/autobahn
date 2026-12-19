#!/usr/bin/env bash
# Baut aus android-app/ eine eigene Android-TEST-App mit Werbung in build-test/android-app:
#  - eigene App-ID de.highwayoverdose.game.test (läuft neben der normalen App, eigener Spielstand)
#  - Name „HO Test“
#  - AdMob-Plugin @capacitor-community/admob 7.2.0 (passt zu Capacitor 7) und die Google-TEST-App-ID im Manifest
# Es werden nur Google-Testanzeigen gezeigt (keine echte Werbung, kein Geld). android-app/ selbst bleibt unverändert.
set -euo pipefail
cd "$(dirname "$0")/.."

APP_ID="de.highwayoverdose.game.test"
ADMOB_APP="ca-app-pub-3940256099942544~3347511713"   # Google-Beispiel-App-ID: nur Testanzeigen

rm -rf build-test
mkdir -p build-test
cp -r android-app build-test/android-app
rm -rf build-test/android-app/node_modules build-test/android-app/android/app/build build-test/android-app/android/.gradle
cd build-test/android-app

node - "$APP_ID" <<'EOF'
const fs = require('fs');
const appId = process.argv[2];
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
pkg.dependencies = { ...pkg.dependencies, '@capacitor-community/admob': '7.2.0' };
fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');
const cfg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8'));
cfg.appId = appId;
cfg.appName = 'HO Test';
fs.writeFileSync('capacitor.config.json', JSON.stringify(cfg, null, 2) + '\n');
EOF
rm -f package-lock.json    # neu auflösen (mit Plugin)

sed -i "s/applicationId \"de.highwayoverdose.game\"/applicationId \"$APP_ID\"/" android/app/build.gradle
sed -i 's#<string name="app_name">Highway Overdose</string>#<string name="app_name">HO Test</string>#' android/app/src/main/res/values/strings.xml
sed -i 's#<string name="title_activity_main">Highway Overdose</string>#<string name="title_activity_main">HO Test</string>#' android/app/src/main/res/values/strings.xml
# AdMob braucht die App-ID im Manifest, sonst beendet sich die App beim Start
grep -q "gms.ads.APPLICATION_ID" android/app/src/main/AndroidManifest.xml || sed -i "s#</application>#    <meta-data android:name=\"com.google.android.gms.ads.APPLICATION_ID\" android:value=\"$ADMOB_APP\"/>\n    </application>#" android/app/src/main/AndroidManifest.xml

# Prüfen, dass alles drin ist
grep -q "applicationId \"$APP_ID\"" android/app/build.gradle
grep -q 'com.google.android.gms.ads.APPLICATION_ID' android/app/src/main/AndroidManifest.xml
grep -q '"@capacitor-community/admob": "7.2.0"' package.json
grep -q '"appId": "de.highwayoverdose.game.test"' capacitor.config.json
echo "Test-App vorbereitet: build-test/android-app ($APP_ID)"
