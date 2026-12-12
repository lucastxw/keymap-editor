# <img alt="Keymap Editor Icon" height="24px" src="./app/public/editor-icon.png" /> ZMK Keymap Editor

A standalone, browser-based WYSIWYG editor for [ZMK Firmware](https://zmk.dev) keymaps — modernized with full devicetree editing (Layers, Conditional Layers, Combos, Macros, Custom Behaviors), Smart Keypress Search & Physical Key Capture, GitHub OAuth & Actions firmware build tracking, and multi-layer PDF/PNG/SVG export.

- **Live Stable Web Version (`main`):** **[https://lucastxw.github.io/](https://lucastxw.github.io/)**
- **Beta / Experimental Preview (`experimental`):** **[https://lucastxw.github.io/experimental/](https://lucastxw.github.io/experimental/)** *(includes ZMK Studio live USB/BLE, Undo/Redo, Pointing Input Processors, `*.conf`/`west.yml` editor, and community module templates)*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./screenshots/editor-dark.png">
  <source media="(prefers-color-scheme: light)" srcset="./screenshots/editor-light.png">
  <img alt="ZMK Keymap Editor showing the Corne 42-key split layout, 5-tab navigation, and layer sidebar" src="./screenshots/editor-light.png">
</picture>

> **Fork & Maintenance Notice**
>
> This project is an actively maintained fork of **[nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor)** by **Nick Coutsos**. When source code updates to the upstream repository were discontinued, this fork modernized the codebase for current ZMK Firmware releases, migrated the frontend to a standalone static Vite + React SPA, and added new workflow, export, and ZMK authoring features.

---

## Accessing the Web & Beta Versions

No installation is required—both versions run directly in your browser as static web apps:

| Version | URL | Branch | Best For |
| --- | --- | --- | --- |
| **Stable Web Version** | **[https://lucastxw.github.io/](https://lucastxw.github.io/)** | `main` | Everyday keymap editing, GitHub commits & Actions build tracking, and PDF/PNG/SVG export. |
| **Beta / Experimental** | **[https://lucastxw.github.io/experimental/](https://lucastxw.github.io/experimental/)** | `experimental` | Testing upcoming features: live ZMK Studio (USB/BLE), Undo/Redo, Pointing & Config tabs, and UI previews. |

### Quick Start
1. **Stable Web Version:** Open **[https://lucastxw.github.io/](https://lucastxw.github.io/)** and pick a **Source** in the top bar:
   - **Demo Presets** to explore without a repository
   - **GitHub Repo (Public URL)** to load any public `owner/zmk-config`
   - **My GitHub (Private & Public)** to sign in (OAuth on Cloudflare Pages or Fine-Grained PAT) and commit changes directly
   - **Local Folder / Local Files / Paste `.keymap`** to edit local files directly
2. **Beta / Experimental Version:** Open **[https://lucastxw.github.io/experimental/](https://lucastxw.github.io/experimental/)** (or click the **Experimental** badge in the top header of the beta site to return to Stable).
   - **Browser note:** Live **ZMK Studio** connections (WebSerial / WebBluetooth) and **Local Folder** editing require a Chromium-based browser (Chrome, Edge, or Brave).
   - **ZMK Studio firmware requirements:** Your firmware must enable `CONFIG_ZMK_STUDIO=y` (and `snippet: studio-rpc-usb-uart` in `build.yaml` for USB) plus a `zmk,physical-layout` and `&studio_unlock` binding (unless `CONFIG_ZMK_STUDIO_LOCKING=n`).

---

## Features

### Visual 5-Tab ZMK Workspace
- **Layers:**
  - Interactive physical layout canvas with responsive keycap sizing and padding, drag-and-drop layer reordering (automatically remapping layer index references across `&mo`/`&lt`/`&to`/`&tog`/`&sl`, combos, and conditional layers), inline layer rename, duplicate layer, and **ZMK Studio Reserved Slots** (`status = "reserved"`).
  - **Quick Assign:** Rapidly populate a layer by typing on your physical keyboard or clicking an on-screen `QWERTY`, `Dvorak`, `Colemak`, or `Colemak Mod-DH` palette.
  - **Configurable Bulk Convert:** Replace any `<behavior> [params]` with another `<behavior> [params]` on the current layer or across all layers with live match counts and 1-click presets.
  - **Rotary Encoders (`sensor-bindings`):** Automatically shown when your keymap or hardware defines sensors, or opt-in from the layer `...` menu.
- **Conditional Layers:** Filter, create, edit, duplicate, and delete `zmk,conditional-layers` rules.
- **Combos:** Interactive mini-keyboard to toggle `key-positions`, configure `timeout-ms`, `require-prior-idle-ms`, `slow-release`, active `layers`, and output bindings.
- **Macros:** Visual step builder for control steps (`&macro_press`, `&macro_release`, `&macro_tap`, `&macro_pause_for_release`, parameterized `&macro_param_*`), key/behavior steps, **+ String Sequence** typing converter, and `wait-ms`/`tap-ms` settings.
- **Behaviors & Reconfigurations:** Create/edit all 13 ZMK behavior drivers (`hold-tap` with clickable `hold-trigger-key-positions` mini-map, `mod-morph`, `tap-dance`, `sticky-key`, `caps-word`, `sensor-rotate`, directional `toggle-mode`, etc.) and override defaults on built-in behaviors (`&mt`, `&lt`, `&sk`, etc.).

### Smart Keypress Search & Capture
- **Smart Search:** Typing a single key (e.g., `e`, `5`, `;`, `[`, space) in the Key Binding Modal pins the exact ZMK keycode (`E`, `N5`, `SEMI`, `LBKT`, `SPACE`) at the top with a **Direct key** badge so pressing `Enter` selects it immediately.
- **Capture Key Mode:** Arm **Capture Key** and press any physical key or modifier chord (`Ctrl+Shift+S`) to bind it directly.

### Keymap Sources & GitHub Workflow
- **Demo Presets:** Built-in Corne (42-key) and 36-key Split (3x5+3) keymaps.
- **My GitHub (Private & Public):** 1-click **Login with GitHub** (via Cloudflare Pages Functions OAuth) or **Fine-Grained PAT** to browse repos/branches/multiple `.keymap` files, review line diffs & commit messages, and commit directly back to GitHub.
- **GitHub Actions Build Status & Firmware Download:** Live build status badge (`passed` / `building` / `failed`), auto-polling after commits, direct Actions run links, and 1-click `.zip` firmware artifact download when signed in.
- **GitHub Repo (Public URL):** Load any public `owner/zmk-config`, automatically saved into a clickable **Repository** dropdown with an **+ Add Repo** toggle.
- **Local Folder (File System API), Local Files & Paste `.keymap`:** Read/save directly on disk in Chromium browsers, upload `.keymap`/layout JSON files, or paste raw DTS alongside built-in physical keyboard presets (`Corne`, `Totem`, `Lily58`, `Sofle`, `Kyria`, `Planck`, `Glove80`, etc.).
- **Raw `.keymap` Code Editor & Deprecation Checks:** Inspect/edit generated devicetree directly and auto-fix legacy ZMK syntax (`&reset` → `&sys_reset`, `label` → `display-name`, missing `&bt` profile index).

### Multi-Format Export & Themes
- Export any or all layers as **PDF** (full-bleed Landscape or 2-up Portrait), **PNG** (opaque or transparent), **JPEG**, **WebP**, or vector **SVG** in **Light** or **Dark** themes.
- Automatic `prefers-color-scheme` support with manual Light / Dark / System theme cycling and customizable keycap display settings (`Raw` vs `Symbols`, OS modifier glyphs, `HYPER`/`MEH` collapsing, behavior badges).

---

## Local Development

```bash
cd app
npm install
npm run dev      # Start Vite dev server
npm test         # Run Vitest unit & interaction tests
npm run build    # Build static bundle to app/dist/
```

From the repository root:

```bash
npm test                     # Run frontend unit & interaction tests
npm run build                # Build static app
npm run deploy:pages         # Build and deploy main to https://lucastxw.github.io/
npm run deploy:experimental  # Build and deploy experimental to https://lucastxw.github.io/experimental/
```

## Deploying on Cloudflare Pages (with 1-Click GitHub Login)

1. Connect this repository in **Cloudflare Pages** with:
   - **Root directory:** `app`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
2. *(Optional, for 1-click **Login with GitHub** on private repos)*:
   - Create a [GitHub OAuth App](https://github.com/settings/developers) with **Authorization callback URL** set to `https://app.example.com/api/github/authorize` (replace with your Cloudflare domain).
   - Add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` in Cloudflare Pages **Settings → Environment variables**.
   - [`app/functions/api/github/authorize.js`](app/functions/api/github/authorize.js) and [`app/functions/api/github/status.js`](app/functions/api/github/status.js) handle the OAuth flow serverlessly. On static-only hosts like GitHub Pages, the **Fine-Grained PAT** option still supports private repos and commits.

---

## AI & Data Privacy Disclaimer

- **AI-Assisted Development:** AI coding tools were used to help implement and iterate on the additional features in this fork—features built primarily for my own personal ZMK keyboard workflow. The core architecture, editor design, and ZMK foundation remain the work of the original developers (**Nick Coutsos** and the **ZMK / ZMK Studio Contributors**), with all new additions personally tested by me on real hardware and keymaps.
- **How Your Data Is Kept Safe:**
  - **100% Client-Side Execution:** All keymap parsing, editing, PNG/JPEG/PDF/SVG export, and local file operations run entirely in your browser. Nothing is sent to any analytics service, third-party backend, or AI service at runtime.
  - **Local Storage Only for Preferences:** Only your UI settings (theme, display options, saved public repo names, and—if you choose to sign in—your GitHub token) are stored locally in your browser's `localStorage`.
  - **Direct GitHub & Hardware Connections:** Repository reads/commits communicate directly with GitHub's official API (`api.github.com`) using your own OAuth token or Fine-Grained PAT (the optional Cloudflare Pages OAuth helper only exchanges the login code for a token and stores no user data). On `experimental`, ZMK Studio connects directly from your browser to your keyboard over WebSerial / WebBluetooth with no intermediary server.

---

## Credits, Inspiration & Attribution

- **Original Creator:** **[Nick Coutsos](https://github.com/nickcoutsos)** — creator of the original **[nickcoutsos/keymap-editor](https://github.com/nickcoutsos/keymap-editor)** project and [nickcoutsos.github.io/keymap-editor](https://nickcoutsos.github.io/keymap-editor/), whose WYSIWYG ZMK editor architecture, GitHub integration, and planned keymap diagram export vision directly inspired this fork.
- **The ZMK Contributors:** **[ZMK Firmware](https://zmk.dev)** ([zmkfirmware/zmk](https://github.com/zmkfirmware/zmk)) and **[ZMK Studio](https://github.com/zmkfirmware/zmk-studio)** ([`@zmkfirmware/zmk-studio-ts-client`](https://github.com/zmkfirmware/zmk-studio-ts-client)) — for the ZMK devicetree specification, keycode/behavior definitions, and Studio RPC protocol.
- **Open-Source Libraries:** React, Vite, Vitest, jsPDF, fuzzysort, and Font Awesome.

## License

- Application source code: **MIT License** — see [LICENSE](./LICENSE) (`Copyright (c) 2021 Nick Coutsos`).
- ZMK keycode and behavior definitions: **MIT License** — see [api/services/zmk/data/LICENSE](./api/services/zmk/data/LICENSE) (`Copyright (c) 2020 The ZMK Contributors`).
