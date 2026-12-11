#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$ROOT_DIR/app"
DIST_DIR="$APP_DIR/dist"
PAGES_REPO="https://github.com/lucastxw/lucastxw.github.io.git"

echo "Building static web app..."
npm --prefix "$APP_DIR" run build

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Cloning $PAGES_REPO..."
git clone --depth 1 --branch main "$PAGES_REPO" "$TMP_DIR"

# Preserve .git while replacing published static files
find "$TMP_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +

cp -R "$DIST_DIR"/. "$TMP_DIR"/
touch "$TMP_DIR/.nojekyll"
cp "$ROOT_DIR/LICENSE" "$TMP_DIR/LICENSE"

cat > "$TMP_DIR/README.md" <<'EOF'
# ZMK Keymap Editor (Static Build)

Live site: **https://lucastxw.github.io/**  
Source repository: **https://github.com/lucastxw/keymap-editor**

This repository hosts the static GitHub Pages build of the ZMK Keymap Editor fork.

## Credits & Attribution

- **Original Creator:** [Nick Coutsos](https://github.com/nickcoutsos) — original [nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor) repository and [nickcoutsos.github.io/keymap-editor](https://nickcoutsos.github.io/keymap-editor/), licensed under the **MIT License** (`Copyright (c) 2021 Nick Coutsos`).
- **ZMK Keycodes & Behaviors:** Derived from [ZMK Firmware](https://zmk.dev) documentation, licensed under the **MIT License** (`Copyright (c) 2020 The ZMK Contributors`).
EOF

cd "$TMP_DIR"
git add -A

if git diff --cached --quiet; then
  echo "No changes to deploy."
  exit 0
fi

git commit -m "Deploy ZMK Keymap Editor static site"
git push origin main

echo "Deployed successfully to https://lucastxw.github.io/"
