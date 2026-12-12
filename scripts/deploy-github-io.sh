#!/usr/bin/env bash
set -euo pipefail

MODE="main"
if [[ "${1:-}" == "--experimental" ]]; then
  MODE="experimental"
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_DIR="$ROOT_DIR/app"
DIST_DIR="$APP_DIR/dist"
PAGES_REPO="https://github.com/lucastxw/lucastxw.github.io.git"

echo "Building static web app ($MODE)..."
npm --prefix "$APP_DIR" run build

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "Cloning $PAGES_REPO..."
git clone --depth 1 --branch main "$PAGES_REPO" "$TMP_DIR"

if [[ "$MODE" == "experimental" ]]; then
  rm -rf "$TMP_DIR/experimental"
  mkdir -p "$TMP_DIR/experimental"
  cp -R "$DIST_DIR"/. "$TMP_DIR/experimental/"
else
  # Preserve .git and experimental/ while replacing root static files
  find "$TMP_DIR" -mindepth 1 -maxdepth 1 ! -name '.git' ! -name 'experimental' -exec rm -rf {} +
  cp -R "$DIST_DIR"/. "$TMP_DIR"/
  touch "$TMP_DIR/.nojekyll"
  cp "$ROOT_DIR/LICENSE" "$TMP_DIR/LICENSE"

  cat > "$TMP_DIR/README.md" <<'EOF'
# ZMK Keymap Editor (Static Build)

Live site: **https://lucastxw.github.io/**  
Experimental preview: **https://lucastxw.github.io/experimental/**  
Source repository: **https://github.com/lucastxw/keymap-editor**

This repository hosts the static GitHub Pages build of the ZMK Keymap Editor fork.

## Credits & Attribution

- **Original Creator:** [Nick Coutsos](https://github.com/nickcoutsos) — original [nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor) repository and [nickcoutsos.github.io/keymap-editor](https://nickcoutsos.github.io/keymap-editor/), licensed under the **MIT License** (`Copyright (c) 2021 Nick Coutsos`).
- **ZMK Firmware & Studio:** [The ZMK Contributors](https://github.com/zmkfirmware/zmk) ([zmk.dev](https://zmk.dev)), licensed under the **MIT License** (`Copyright (c) 2020 The ZMK Contributors`).
EOF
fi

cd "$TMP_DIR"
git add -A

if git diff --cached --quiet; then
  echo "No changes to deploy."
  exit 0
fi

if [[ "$MODE" == "experimental" ]]; then
  git commit -m "Deploy ZMK Keymap Editor experimental build"
else
  git commit -m "Deploy ZMK Keymap Editor static site"
fi
git push origin main

if [[ "$MODE" == "experimental" ]]; then
  echo "Deployed successfully to https://lucastxw.github.io/experimental/"
else
  echo "Deployed successfully to https://lucastxw.github.io/"
fi
