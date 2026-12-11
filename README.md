# <img alt="Keymap Editor Icon" height="24px" src="https://github.com/nickcoutsos/keymap-editor/assets/1165066/6675cc0d-d6cd-40a6-9d2a-fa4a86749a6e" /> Keymap Editor

A browser-based WYSIWYG editor for [ZMK Firmware](https://zmk.dev) keymaps, modernized as a standalone static web application with multi-layer PDF/PNG export.

**Try it live:** **[https://lucastxw.github.io/](https://lucastxw.github.io/)**

> **Fork Notice**
>
> This repository is an actively maintained fork of **[nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor)** by **Nick Coutsos**. Because source code updates to the upstream repository were discontinued, this fork updates the codebase for modern ZMK Firmware requirements, converts the frontend into a standalone static Vite + React app, and adds layer image & PDF export.

## What's New in This Fork

- **Modern ZMK Firmware Support (2024–2026)**
  - Replaced deprecated `&reset` with `&sys_reset`.
  - Added `&soft_off`, `&studio_unlock` (ZMK Studio), `&kt` (Key Toggle), `&gresc` (Grave/Escape), and pointing/mouse behaviors `&mkp`, `&mmv`, `&msc` with `#include <dt-bindings/zmk/pointing.h>`.
  - Updated `&bt` (`BT_CLR_ALL`, `BT_DISC`), `&out` (`OUT_NONE`, corrected `OUT_BLE`/`OUT_USB` descriptions), `&rgb_ug` (`RGB_ON`, `RGB_OFF`), and `keys.h` keycodes (`GLOBE`, `C_SUBTITLES`, `SYSTEM_POWER`, `SYSTEM_SLEEP`, `SYSTEM_WAKE_UP`).
  - Client-side `.keymap` devicetree parser & generator supporting `#define` layer constants, nested modifier calls (e.g. `LA(LC(TAB))`), custom behaviors, `display-name` (with legacy `label` fallback), and surgical DTS updates that preserve surrounding `combos`, `behaviors`, `macros`, and `conditional_layers`.
- **Standalone Static Web App (GitHub Pages Ready)**
  - **Demo Presets:** Built-in Corne (42-key) and 36-key Split (3x5+3) keymaps.
  - **My GitHub (Private & Public):** 1-click **Login with GitHub** (via Cloudflare Pages Functions OAuth) or Fine-Grained Personal Access Token (PAT) to browse your public/private repos, load `.keymap` files, and commit changes back.
  - **Public GitHub Repo Loader:** Load any public `owner/repo` directly in the browser (e.g., `owner/zmk-config`).
  - **Local Files & Paste:** Load `.keymap` / `keymap.json` and optional `info.json` / `<keyboard>.json` layout files, edit visually, and download or copy the updated `.keymap`.
  - **Light / Dark / System Theme:** Automatic `prefers-color-scheme` support with manual toggle.
- **Layer Image & Multi-Page PDF Export**
  - Render each layer as a crisp image matching the web UI, complete with the **layer number badge**, **layer name**, and **keyboard layout** (including rotated keys).
  - Export as **PDF** (1 layer/page Landscape or 2 layers/page Portrait), **PNG** (opaque or transparent background), **JPEG**, **WebP** (opaque or transparent), or vector **SVG** (opaque or transparent), in Light or Dark image themes, either as a combined sheet or individual files per layer.

## Local Development

```bash
cd app
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit tests
npm run build    # Build static bundle to app/dist/
```

From the repository root:

```bash
npm test         # Run frontend unit tests
npm run build    # Build static app
npm run deploy:pages  # Build and deploy to lucastxw.github.io
```

## Deploying on Cloudflare Pages (with 1-Click GitHub Login)

1. Connect this repository in **Cloudflare Pages** with:
   - **Root directory:** `app`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
2. *(Optional, for 1-click **Login with GitHub** on private repos)*:
   - Create a [GitHub OAuth App](https://github.com/settings/developers) with **Authorization callback URL** set to `https://app.example.com/api/github/authorize` (replace with your Cloudflare domain).
   - Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in Cloudflare Pages **Settings → Environment variables**.
   - The included [`app/functions/api/github/authorize.js`](app/functions/api/github/authorize.js) and [`app/functions/api/github/status.js`](app/functions/api/github/status.js) Pages Functions handle OAuth automatically. On static-only hosts without these secrets, the **Fine-Grained Token (PAT)** option still works for private repos.

## Credits & Attribution

- **Original Creator:** **[Nick Coutsos](https://github.com/nickcoutsos)** — creator of the original [nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor) project and [nickcoutsos.github.io/keymap-editor](https://nickcoutsos.github.io/keymap-editor/).
- **ZMK Keycodes & Behaviors:** Sourced from [ZMK Firmware](https://zmk.dev) documentation.

## License

- Application source code: **MIT License** — see [LICENSE](./LICENSE) (`Copyright (c) 2021 Nick Coutsos`).
- ZMK keycode and behavior definitions: **MIT License** — see [api/services/zmk/data/LICENSE](./api/services/zmk/data/LICENSE) (`Copyright (c) 2020 The ZMK Contributors`).
