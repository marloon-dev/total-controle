#!/bin/sh
# Rasteriza os ícones (macOS: qlmanage + sips) e gera os do computador (Tauri) e do Android/iOS.
set -e
cd "$(dirname "$0")/.."
T=$(mktemp -d)
for n in icon-square icon-maskable logo; do qlmanage -t -s 1024 -o "$T" "public/icons/$n.svg" >/dev/null 2>&1; done
cp "$T/icon-square.svg.png" assets/icon-only.png
cp "$T/icon-maskable.svg.png" assets/icon-foreground.png
sips -z 512 512 "$T/logo.svg.png" --out public/icons/logo-512.png >/dev/null
sips -z 192 192 "$T/logo.svg.png" --out public/icons/logo-192.png >/dev/null
sips -z 512 512 "$T/icon-maskable.svg.png" --out public/icons/icon-maskable.png >/dev/null
npx tauri icon assets/icon-only.png
npx --yes @capacitor/assets generate --android --ios --iconBackgroundColor '#0d1e2b' --iconBackgroundColorDark '#0d1e2b' --splashBackgroundColor '#0d1e2b' --splashBackgroundColorDark '#0d1e2b'
