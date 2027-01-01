<div align="center">

<img src="web/app/public/logo.png" alt="ISO pod Logo" width="108" height="108" />

# ISO pod

**Pure Sound. Pocket Hi-Fi.**

An open-source, multi-source Hi-Fi music streaming PWA crafted for **iOS**, **Android**, **tablets**, and **Windows** — no subscriptions, no clutter, just fast playback and tactile design.

[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg?style=flat-square)](LICENSE)
[![React 19](https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 8](https://img.shields.io/badge/Vite_8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![pnpm](https://img.shields.io/badge/pnpm-F69220?style=flat-square&logo=pnpm&logoColor=white)](https://pnpm.io/)

**[Editions](#-two-signature-editions)** · **[Features](#-features)** · **[Architecture](#-audio-pipeline)** · **[App Map](#-routes--app-map)** · **[Shortcuts](#-keyboard-shortcuts)** · **[Quick Start](#-quick-start)** · **[Changelog](CHANGELOG.md)**

</div>

---

## ✨ Two Signature Editions

Instead of spreading polish thin across half a dozen themes, **ISO pod** focuses on **two complete, end-to-end UI editions**. Every surface — navigation chrome, startup screen, player deck, Full-Screen stage, lyrics panel, modals, and sound cues — transforms cohesively when you switch.

| | **Glassmorphism** (`primary`) | **Retro iPod** (`retro`) |
| :--- | :--- | :--- |
| **Palette** | Obsidian & Crimson Liquid Glass (`#121218` · `#FA243C`) | Brushed Aluminum & Aqua LCD (`#E3E5EA` · `#146EF5`) |
| **Stage Finishes** | `Liquid Glass` · `Smoke Obsidian` | `Classic LCD` · `OLED Slate` |
| **Startup Intro** | Frosted liquid orb & adaptive backdrop | Backlit Aqua LCD boot screen |
| **Tactile Feedback** | Silent, fluid spring motion | Authentic piezo click-wheel ticks & Android haptics |

---

## 🎧 Features

### Playback, Lossless Audio & DSP
- **Multi-Source Streaming** — Built-in Hi-Res Lossless FLAC (`HI_RES_LOSSLESS` / `24-bit`), YouTube Music, Audius (`320 kbps`), iTunes charts, and custom audio addons.
- **Offline Audio Cache** — Cache tracks locally in `CacheStorage` for instant, zero-network playback. User offline audio (`isopod-offline-audio-*`) is preserved independently across app-shell updates.
- **Studio Audio Chain** — **10-Band EQ** (`32 Hz – 16 kHz`) with 14 presets, `+12 dB` Bass Boost, and JSON preset import/export; **Smart Loudness Leveler** (Web Audio dynamics compressor); and `0s–12s` **Crossfade** with **AutoPlay**.
- **Lock-Screen & Mini Player** — Full `MediaSession` metadata, multi-size artwork (`96–512 px`), safe seek clamping, **Sleep Timer** (`20s` fade-out), and Picture-in-Picture / draggable floating Mini Player.

### Full-Screen Stage, Lyrics & Visualizers
- **3 Player Modes** — `Classic`, `Turntable` (vinyl), and `iPod` (interactive click wheel with selectable finishes: Silver, Black, U2, Gold, Blue).
- **4 Beat-Synced Visualizers** — `Rainbow Bars`, `Beat Waves`, `Beat Pulse`, or `Off`.
- **Word-Timed Lyrics & Translation** — Auto-translation (**English** & **Hinglish**), romanization toggle, per-song sync offset stepper (`-100ms / +100ms`), and **3 reveal animations** (`Fluid Glow`, `Karaoke Sweep`, `Typewriter`) plus `Off`.
- **Export & Share Lyrics** — One-click **Copy Plain Lyrics**, **Download Synced `.lrc`** (honoring your per-song offset), and `1080×1080` **Share Lyric Quote Card (PNG)**.
- **Screen Wake Lock** — Keeps your display awake automatically while reading synced lyrics in Full-Screen mode, and re-acquires smoothly when returning to the tab.

### Queue, Library & Portability
- **Touch-First Up Next Queue** — Pointer-based **drag-to-reorder handle** (works across iOS Safari, Android Chrome, and Windows), **swipe-left-to-remove**, Smart Shuffle (spaces artists apart), Remove Duplicates, Sort by Title / Artist / Duration, and **Save Queue as Playlist**.
- **Persistent Local Library** — Unlimited playlists, favorites, and play history stored in **IndexedDB** (`idb`).
- **Portable Exports & Backups** — One-click **`.m3u8` playlist export** (compatible with VLC, Foobar, Windows Media Player, and mobile players) plus full **JSON backup/restore** in Settings and Library.
- **Quick Command Palette (`Ctrl / ⌘ + K`)** — Instant keyboard launcher for routes, local playlists, playback actions, Loudness Leveler, UI Edition switching, and backup exports.

### Cross-Platform PWA Polish & Social
- **Offline-Ready App Shell (`sw.js`)** — Pre-caches shell assets for fast repeat loads and offline boot without interfering with `/api/*`, Range audio streams, or ONNX models.
- **PWA App Shortcuts** — Long-press the home-screen icon on iOS/Android for direct **Search Music** (`/search`) and **My Library** (`/library`) launchers.
- **Mobile Ergonomics** — Live **virtual keyboard detection** hides bottom tabs and the floating bar while typing; live **online/offline status** powers offline banners and cache indicators; **Error Boundary** prevents white-screen crashes.
- **Listen Together** — Real-time synchronized party sessions backed by the Go WebSocket server (`/settings/listen-together` and `/invite/:code`).

---

## 🔄 Audio Pipeline

### Stream Resolution Priority
```text
Track Request
  ├─► 0. Local Offline Cache  (CacheStorage blob playback)
  ├─► 1. Custom Audio Addons  (24-bit Hi-Res / FLAC priority)
  ├─► 2. Built-in Lossless    (HI_RES_LOSSLESS → LOSSLESS)
  ├─► 3. YouTube Music        (DASH: FLAC/ALAC → 256k AAC → Opus)
  └─► 4. Audius / iTunes      (320 kbps MP3 / preview fallback)
```

### Web Audio DSP Chain
```mermaid
flowchart LR
  S["Stream Source\n(FLAC / YTM / Audius)"] --> EQ["10-Band EQ\n+ Bass Boost"]
  EQ --> LV["Smart Loudness Leveler\n(DynamicsCompressor)"]
  LV --> XF["0s–12s Crossfade\n& AutoPlay"]
  XF --> OUT["Audio Output\n(iOS / Android / Windows)"]
```

---

## 🗺️ Routes & App Map

Every route is lazy-loaded behind a dedicated skeleton and pre-warmed on link hover or focus:

| Route | Page |
| :--- | :--- |
| `/home` | Personalized Home feed, mood mixes & recommendations |
| `/new` | Charts, trending releases & multi-source discovery |
| `/search` | Unified search across YouTube Music, Audius & iTunes |
| `/album/:id` · `/artist/:id` · `/playlist/:id` · `/browse/:id` | Detail views & editorial shelves |
| `/library` · `/library/:section` | Local playlists, favorites, history, `.m3u8` & JSON backup |
| `/settings` | UI edition, lyrics, audio DSP, offline cache & storage |
| `/settings/listen-together` · `/invite/:code` | Real-time party playback & invite links |
| `/extension` | Companion browser extension setup & status |

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause |
| `←` / `→` | Seek `-10s` / `+10s` |
| `Ctrl / ⌘` + `←` / `→` | Previous / Next Track |
| `Ctrl / ⌘` + `↑` / `↓` | Volume Up / Down |
| `Ctrl / ⌘` + `K` | Open Quick Command Palette |
| `Ctrl / ⌘` + `F` or `/` | Focus Search |
| `L` | Toggle Lyrics Panel |
| `Q` | Toggle Up Next Queue |
| `F` | Toggle Full-Screen Player |
| `P` | Toggle Floating Mini Player |
| `S` / `Shift + S` | Share Song Card / Toggle Shuffle |
| `M` | Mute / Unmute |
| `?` | Show / Hide Shortcuts Modal |
| `Esc` | Close Active Modal, Palette, Drawer, or Panel |

---

## 🧱 Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **UI & Routing** | React 19, TypeScript, Tailwind CSS v4, React Router v8, Lucide Icons, TanStack Virtual |
| **State & Persistence** | Zustand, TanStack Query, IndexedDB (`idb`), `CacheStorage`, Service Worker (`sw.js`) |
| **Audio & Playback** | Web Audio API, Shaka Player, HLS.js, `youtubei.js`, `essentia.js`, `signalsmith-stretch`, ONNX Runtime Web |
| **Backend, Edge & Tooling** | Vite 8, Vitest 5, pnpm workspaces, Prettier, EditorConfig, Vercel Edge Functions, Cloudflare Workers, Go |

---

## 📁 Repository Layout

```text
ISO-pod/
├── api/                     # Vercel Edge Functions (/api/proxy, /api/feedback)
├── backend/                 # Go WebSocket server for Listen Together
├── web/
│   ├── app/                 # Main React + Vite PWA (@bitchord/app)
│   │   ├── public/          # Icons, manifest.webmanifest & sw.js
│   │   └── src/
│   │       ├── components/  # CommandPalette, ErrorBoundary, EQ, Theme, Share modals
│   │       ├── data/        # Music sources, IndexedDB library, .m3u8 export, taste engine
│   │       ├── lib/         # Platform, haptics, theme, iOS proxy & rate limiter
│   │       ├── lyrics/      # Sync clock, translation, .lrc/plain export & reveal settings
│   │       ├── pages/       # Lazy-loaded route views
│   │       ├── playback/    # Audio engines, AutoMix, background keep-alive & queue
│   │       ├── shell/       # AppShell, FullScreenPlayer, Lcd, UpNext, Wake Lock, status hooks
│   │       └── state/       # Zustand stores (player, ui, equalizer, dacAudio)
│   ├── extension/           # Companion browser extension (@bitchord/extension)
│   ├── shared/              # Shared bridge protocol & types (@bitchord/shared)
│   ├── ios-proxy/           # Cloudflare Worker CORS proxy for iOS/Safari
│   ├── api/                 # Mirror of root Vercel Edge Functions
│   └── fixtures/            # Recorded API fixtures for tests
├── .editorconfig            # Shared editor formatting defaults
├── .prettierrc.json         # Prettier configuration
├── vercel.json              # Vercel build, rewrites, CSP & cache headers
├── CHANGELOG.md             # Chronological milestone log
└── LICENSE                  # GNU GPL v3.0
```

---

## 🚀 Quick Start

**Prerequisites:** Node.js `>= 22`, `pnpm` `9.15.9` (or `npx`), and Go (optional — only for `backend/`).

```bash
# 1. Clone the repository
git clone https://github.com/theRedDragonEmperor/ISO-pod.git
cd ISO-pod

# 2. Install workspace dependencies
npx --yes pnpm@9.15.9 --dir web install

# 3. Start the local dev server
npx --yes pnpm@9.15.9 --dir web dev
# → http://127.0.0.1:5173
```

### Verification & Tooling

```bash
# Typecheck all packages (shared, extension, app)
npx --yes pnpm@9.15.9 --dir web typecheck

# Run test suite (39 test files)
npx --yes pnpm@9.15.9 --dir web test

# Production build
npx --yes pnpm@9.15.9 --dir web build

# Code formatting
npx --yes pnpm@9.15.9 --dir web format:check
npx --yes pnpm@9.15.9 --dir web format

# Go Listen Together server tests
cd backend && go test ./...
```

---

## ☁️ Deployment

### 1. Frontend & Edge Functions — Vercel
Root [vercel.json](vercel.json) is preconfigured to install and build `@bitchord/app` (`web/app/dist`), serve `/api/*` via Edge Functions, and apply strict security and caching headers (`sw.js` served with `no-cache`, hashed `/assets/*` served `immutable`).

### 2. iOS / Safari CORS Proxy — Cloudflare Workers
```bash
cd web/ios-proxy
npx wrangler deploy
```

### 3. Listen Together Server — Go / Render
Deploy with [backend/render.yaml](backend/render.yaml) (`go build -o server .`, health check `/healthz`) or run locally:
```bash
cd backend
go run .
```

---

## 🛡️ Security & Reliability

- **Strict Security Headers** — [vercel.json](vercel.json) enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Permissions-Policy` (with `usb=(self)` scoped for WebUSB).
- **Hardened Edge & Worker Proxies** — Enforce `https:` only, exact host allowlists, manual redirect validation (up to 3 hops), URL/body/range caps, `Set-Cookie` stripping, and sliding-window per-IP rate limiting.
- **Automated Config Drift Tests** — `proxyAllowlist.test.ts` ensures host allowlists stay synchronized across `api/proxy.js`, `web/api/proxy.js`, `web/ios-proxy/worker.js`, `vite.config.ts`, and `iosProxy.ts`.
- **Safe Client Imports** — Library backup (`.json`) and EQ preset (`.json`) imports enforce size caps, schema/numeric clamping, and safe image URL schemes.

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feat/my-change`
3. Run checks before opening a PR:
   ```bash
   npx --yes pnpm@9.15.9 --dir web typecheck
   npx --yes pnpm@9.15.9 --dir web test
   npx --yes pnpm@9.15.9 --dir web format:check
   ```
4. Open a Pull Request describing your changes

See [CHANGELOG.md](CHANGELOG.md) for the full release history.

---

## 📄 License

Distributed under the **GNU General Public License v3.0**. See [LICENSE](LICENSE) for details.  
Ported AutoMix DSP components remain under **AGPL-3.0** — see [web/app/src/playback/automix/NOTICE.md](web/app/src/playback/automix/NOTICE.md).
