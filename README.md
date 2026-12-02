# AETHERPad

> **Enterprise Real-Time Collaborative Learning, Engineering, Blackboard, Code Lab, Live Presentation & Global Localization Platform**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)](https://fastify.dev/)
[![Expo](https://img.shields.io/badge/Expo-SDK_53-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React_Native-0.79-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![WebRTC](https://img.shields.io/badge/WebRTC-P2P_%26_Media-333333?logo=webrtc&logoColor=white)](https://webrtc.org/)
[![PWA](https://img.shields.io/badge/PWA-Offline_First-5A0FC8)](https://web.dev/progressive-web-apps/)
[![i18n](https://img.shields.io/badge/Localization-30_Languages_%2B_RTL-10B981)](#global-localization-world-clock--30-language-translation)

---

## About AETHERPad

**AETHERPad** is a unified, offline-first collaborative workspace built for **universities, technical bootcamps, R&D teams, product engineering organizations, and distributed DevOps/CloudOps cohorts**. It brings together structured collaborative note-taking, freehand blackboard instruction, an in-browser multi-language code/SQL/notebook workbench, role-gated instructor teleprompting, voice-driven accessibility, movable Picture-in-Picture (PiP) recording, enterprise conferencing/export connectors, and 30-language localization with live World Clock coordination—all delivered across a **Progressive Web App (PWA)**, a **Real-Time WebSocket + WebRTC Server**, an **Embeddable TypeScript SDK**, and a **Native iOS & Android Mobile App**.

---

## Technology Stack & Frameworks

### Core Languages, Build & Monorepo Tooling

| Layer | Technology / Framework | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Language** | TypeScript (strict ESM) | `^5.8.3` | End-to-end static typing across web, server, SDK, shared domain, and mobile |
| **Package Manager** | pnpm Workspaces | `10.20.0` | Multi-package monorepo workspace orchestration (`apps/*`, `packages/*`) |
| **Runtime** | Node.js (ESM + native test runner) | `22+` | Backend execution and `--experimental-strip-types` zero-config unit/integration tests |
| **Dev Runner** | `tsx` | `^4.19.4` | Hot-reloading TypeScript server development |

### Frontend Web Application (`@elearningpad/web`)

| Layer | Technology / Framework | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React & React DOM | `^19.1.0` | Component architecture, concurrent updates, error boundaries, and ARIA accessibility |
| **Bundler & Dev Server** | Vite + `@vitejs/plugin-react` | `^6.3.5` / `^4.4.1` | Fast production bundling, CSS optimization, and chunk splitting |
| **Icons & QR** | `lucide-react`, `qrcode` | `^0.511.0`, `^1.5.4` | Accessible vector iconography and instant mobile/classroom QR invite generation |
| **Progressive Web App** | Service Worker (`sw.js`) + Web App Manifest | Web Standard | Offline-first caching, installable desktop/mobile PWA, and Web Share Target |
| **Styling & Theming** | Modern CSS Design Tokens (`light-dark()`) | CSS Color 5 | System/Light/Dark switching with zero FOUC, dyslexia-friendly spacing mode, and logical RTL support |
| **In-Browser Python** | Pyodide (WebAssembly Python 3.12) + Offline Fallback | WebAssembly | Isolated browser Python execution with real Variable Explorer inspection |
| **In-Browser JS Sandbox** | Dedicated Web Worker | Web Workers API | Isolated JavaScript execution without blocking the UI thread |
| **Drawing Engine** | HTML5 Canvas 2D API | Web Standard | Freehand Chalk, Pen, Highlighter, Eraser, Undo history, and PNG export |
| **Voice & Speech** | Web Speech API (`SpeechRecognition` & `speechSynthesis`) | Web Standard | Voice Commands, Speech-to-Text (STT), Text-to-Speech (TTS), Speech-to-Speech (STS), and React-to-Speech |
| **Media & Recording** | `MediaDevices`, `MediaRecorder`, Picture-in-Picture API | Web Standard | Movable PiP presenter studio, camera/mic & screen capture, `.webm` local recording & download |
| **Internationalization** | `Intl.DateTimeFormat` + 30-Language Dictionary | ECMA-402 | Real-time World Clock, timezone overlap conversion, localized dates/numerals, and full RTL flipping |

### Real-Time Sync, WebRTC & API Server (`@elearningpad/server`)

| Layer | Technology / Framework | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **HTTP Server** | Fastify | `^5.3.2` | High-throughput REST API, unified production PWA static serving, and true HTTP `404` handling |
| **Real-Time Transport** | `@fastify/websocket` | `^11.1.0` | Live room state synchronization and WebRTC SDP/ICE peer signaling |
| **CORS Middleware** | `@fastify/cors` | `^11.0.1` | Cross-origin support for embedded SDK widgets and native mobile clients |
| **Persistence** | Local JSON Room Store (swappable storage interface) | Built-in | Zero-dependency room, participant, revision, invite, and review persistence |

### Native Mobile App (`@elearningpad/mobile`)

| Layer | Technology / Framework | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Mobile Framework** | Expo | `~53.0.9` | Cross-platform native iOS & Android builds, permissions, and RTL support (`supportsRTL: true`) |
| **Native UI Engine** | React Native | `0.79.2` | Native mobile studio with Pad, Tutor Pacing, Study Assistant, Global (World Clock + 30-Lang Translator), and QR/Code Join |
| **React Runtime** | React | `19.0.0` | Shared component patterns and state hooks |
| **Status Bar** | `expo-status-bar` | `~2.2.3` | Native status bar integration |

### Embeddable SDK & Shared Core (`@elearningpad/sdk`, `@elearningpad/shared`)

| Package | Standards & Capabilities |
| :--- | :--- |
| **`@elearningpad/sdk`** | Custom Elements v1 (`<elearningpad-studio>` Web Component), Typed HTTP/WebSocket Room Client, WebRTC P2P & Media Session Manager (`RTCPeerConnection` / `RTCDataChannel`), and Custom DevOps/Workflow Plugin Registry |
| **`@elearningpad/shared`** | Canonical TypeScript domain contracts, RBAC permission matrix, SVG Avatar Generator, Workshop Templates, Local Socratic Study Engine, 30-Language i18n/RTL Engine, and World Clock Timezone Engine |

---

## Enterprise System Architecture

```mermaid
flowchart TB
    subgraph Clients["Multi-Platform Clients"]
        PWA["Web Studio PWA<br/>(React 19 + Vite 6 + SW)"]
        Mobile["Native Mobile App<br/>(Expo 53 + React Native 0.79)"]
        Embed["External LMS / Portal<br/>(&lt;elearningpad-studio&gt; SDK)"]
    end

    subgraph Shared["Shared Domain & SDK Packages"]
        SDK["@elearningpad/sdk<br/>(Client + WebRTC + Plugins + Embed)"]
        Core["@elearningpad/shared<br/>(Types + RBAC + i18n/30 Langs + World Clock + Local AI)"]
    end

    subgraph Server["Unified Real-Time Server (@elearningpad/server — Fastify 5)"]
        REST["REST API<br/>(/api/rooms, /invites, /assistant, /translate, /connectors)"]
        WS["WebSocket Hub<br/>(/ws/:slug — Room Sync + WebRTC Signaling)"]
        Static["Static PWA Delivery<br/>(apps/web/dist + HTTP 404)"]
        Store["Room & Revision Store"]
    end

    subgraph External["Optional External Enterprise Connectors"]
        Meet["Zoom / MS Teams / Google Meet / Jitsi"]
        Collab["Slack / Teams Webhooks / Notion / Cloud Drives"]
        Trans["LibreTranslate / MyMemory API<br/>(Automatic Offline Fallback)"]
    end

    PWA --> SDK
    Mobile --> SDK
    Embed --> SDK
    SDK --> Core
    SDK <-->|HTTPS / JSON| REST
    SDK <-->|WSS / SDP / ICE| WS
    PWA <-->|P2P Audio/Video/Data| PWA
    REST --> Store
    WS --> Store
    REST -.->|Optional Relay| Collab
    REST -.->|Optional Live Translate| Trans
    PWA -.->|Dedicated Stage| Meet
```

---

## Core Platform Capabilities

### 1. Collaborative Pad, Drag-and-Drop & People Group Organizer
- **Author-Color-Coded Lines & Deep Links:** Every line carries author attribution, illustrated or uploaded profile avatars, and permanent `#L<n>` anchor links.
- **Full Drag-and-Drop & CRUD:** Reorder lines via the `⋮⋮` drag handle or `↑/↓`, duplicate, delete, lock lines as an instructor, toggle **Author Group View**, scrub history with the **Time Slider**, and export Markdown.
- **People & Cohort Group Organizer:** Full CRUD for participants and team/breakout groups with drag-and-drop assignment across groups and CSV roster export.
- **Collision-Free Exercise Grid:** Structured per-learner submission cards with inline **Tutor Reviewer** approval, revision requests, and rubric feedback.

### 2. Full Freehand Blackboard & Spatial Canvas
- **HTML5 `<canvas>` Drawing Layer:** Switch between **Blackboard**, **Whiteboard**, and **Dot-Grid** surfaces with **Chalk**, **Pen**, **Highlighter**, and **Eraser** tools, stroke size controls, undo stack, clear, and one-click PNG export.
- **Spatial Collaboration Layer:** Draggable sticky notes, cloud architecture nodes, code cards, frames, smart connectors, and dot voting layered cleanly with the drawing canvas.

### 3. 4-Pane Code, SQL, Notebook & DevOps/CloudOps Workbench
- **Multi-Pane Lab:** File explorer, code editor, live **Variable Explorer**, interactive SQL schema & sortable result grids, and `.ipynb` multi-language notebooks.
- **Multi-Engine Execution:** Isolated browser **Python 3.12 (Pyodide WebAssembly + offline fallback)**, in-browser **SQL engine** querying live room tables (`attendance`, `workshop_roster`, `sprint_tasks`, `experiments`), isolated **JavaScript Web Worker**, and a **DevOps/CloudOps terminal** (`kubectl`, `docker`, `terraform`, `git`, `helm`, `aws`, `gcloud`).
- **Dual Split Workspace:** Side-by-side split view allowing any two workspaces (e.g., Pad + Code Lab, Blackboard + Tutor Prompter, or Meetings + Pad) simultaneously.

### 4. Tutor Cockpit, Tutor Reviewers & Private Instructor Teleprompter
- **Private Instructor Teleprompter:** Role-gated exclusively to `host`, `ta`, and `tutor-reviewer` roles (completely hidden from learners and stored privately in the instructor's local browser). Features auto-scroll speed, font-size & mirror controls, live tutor self-view camera, Mute / Hold-to-Talk, and a live **Visible Students** strip with profile images and pacing flags.
- **Real-Time Classroom Operations:** Green/Yellow/Red pacing flags, synchronized countdown timer, live polls, breakout sub-pads with 1-click merge, spaced-repetition flashcards, and QR/code role-based invites.

### 5. Movable Picture-in-Picture (PiP), Camera/Mic & Screen Recording Studio
- **Persistent Presentation Dock:** Always-accessible top dock controls for **Movable PiP**, **Camera & Mic**, **Screen Record**, **Meetings & Share**, and **World Clock**.
- **Floating Draggable PiP Window:** Drag anywhere on screen, snap to corners, resize/minimize, pop out to OS-level Picture-in-Picture, and record camera or screen sessions locally to downloadable `.webm` clips via `MediaRecorder`.

### 6. Meetings, Video Streaming & Enterprise Connectors Hub
- **Dedicated In-App Meeting Stage:** Launch or embed **Zoom**, **Microsoft Teams**, **Google Meet**, or built-in **WebRTC / Jitsi** rooms without leaving AETHERPad.
- **Video Player & Live Stream Deck:** Load local videos, HLS/MP4 streams, or session recordings and insert timestamped notes directly into the Pad.
- **Connectors & Any-Format Export:** Relay summaries to **Slack** / **Microsoft Teams** webhooks and **Notion**, generate **Google Drive / OneDrive / Dropbox** handoff packages, and export workspaces as `.md`, `.html`, `.doc`, `.ipynb`, `.csv`, or `.json`.

### 7. Voice Activation & Speech Accessibility
- **Hands-Free Voice Commands:** Switch tabs, set pacing flags, open PiP, start timers, or dictate notes by voice.
- **Complete Speech Suite:** **Speech-to-Text (STT/ASR)** dictation into the Pad, **Text-to-Speech (TTS)** read-aloud with native accent & speed controls, **Speech-to-Speech (STS)** conversational study feedback, and **React-to-Speech** live announcements.

### 8. Global Localization, World Clock & 30-Language Translation
- **30-Language Interface + Automatic RTL:** Instant UI localization across 30 languages with full Right-to-Left layout flipping for **Arabic, Hebrew, Persian, and Urdu**.
- **Live World Clock & Cohort Scheduler:** Real-time multi-city clocks, day/night indicators, interactive UTC overlap slider for global teams, and one-click schedule posting to the Pad.
- **30-Language Live/Offline Translator:** Translate custom notes or Pad content into any of the 30 languages with native-accent TTS playback and one-click insertion into the Pad.

---

## Monorepo Architecture

```text
AETHERPad/
├── apps/
│   ├── web/            # @elearningpad/web — React 19 + Vite 6 Offline-First PWA Studio
│   │   ├── public/     # PWA manifest, Service Worker (sw.js), branded favicon & OG card
│   │   └── src/
│   │       ├── features/
│   │       │   ├── pad/        # Collaborative Pad, DnD lines, People/Group CRUD, Exercise Grid
│   │       │   ├── canvas/     # Freehand HTML5 Blackboard & Spatial Canvas
│   │       │   ├── ide/        # 4-Pane Code/SQL/Notebook/DevOps Workbench + Pyodide
│   │       │   ├── tutor/      # Tutor Cockpit, Reviewer Queue & Private Teleprompter
│   │       │   ├── pm/         # Drag-and-Drop Sprint & Project Kanban Board
│   │       │   ├── connect/    # Zoom/Teams/Meet Stage, Video Player, Slack/Notion/Drive Hub
│   │       │   ├── media/      # Movable Floating PiP Studio + MediaRecorder
│   │       │   ├── voice/      # Voice Commands, STT, TTS, STS & React-to-Speech
│   │       │   ├── i18n/       # 30-Language Localization, RTL, World Clock & Translator
│   │       │   ├── ai/         # Study Assistant Panel (Offline Socratic + Optional Gateway)
│   │       │   └── rtc/        # WebRTC Peer Huddle & DataChannel Panel
│   │       └── pages/          # HomePage, StudioRoomPage, SDKPlaygroundPage, NotFoundPage
│   ├── server/         # @elearningpad/server — Fastify 5 REST, WebSocket Sync & WebRTC Signaling
│   └── mobile/         # @elearningpad/mobile — Expo 53 / React Native 0.79 Native iOS & Android App
├── packages/
│   ├── shared/         # @elearningpad/shared — Domain Types, RBAC, Avatars, Templates, i18n, World Clock
│   └── sdk/            # @elearningpad/sdk — <elearningpad-studio> Web Component, Client, WebRTC, Plugins
└── docs/
    ├── architecture.md # Architectural design documentation
    └── quality/        # Q01–Q20 Release Quality Gate report & visual verification screenshots
```

---

## Role-Based Access Control (RBAC)

| Role | Pad & Canvas Edit | Run Code & SQL | Tutor Review Queue | Private Instructor Teleprompter | Lock Lines & Moderate |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **`host`** (Instructor / Host) | Yes | Yes | Yes | **Unlocked** | Yes |
| **`ta`** (Co-Instructor / TA) | Yes | Yes | Yes | **Unlocked** | Yes |
| **`tutor-reviewer`** (Tutor Reviewer) | Yes | Yes | Yes | **Unlocked** | Rubric / Review |
| **`collaborator`** (Learner / Team) | Yes | Yes | Submit Only | Hidden | No |
| **`reviewer`** (External Reviewer) | Comment | Yes | Comment | Hidden | No |
| **`observer`** (Read-Only Guest) | Read-Only | Read-Only | Read-Only | Hidden | No |

---

## REST & WebSocket API Reference

| Method / Protocol | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health, uptime, active room count, and WebRTC signaling status |
| `GET` | `/api/templates` | Available workspace starter templates |
| `GET` / `POST` | `/api/rooms` | List rooms or create a new room from a template |
| `GET` / `PUT` | `/api/rooms/:slug` | Fetch or update room state |
| `POST` | `/api/rooms/:slug/invites` | Generate role-scoped invite token & mobile join code |
| `GET` | `/api/invites/resolve/:code` | Resolve a classroom/mobile join code (`COHORT-01`, `REVIEW-01`) |
| `POST` | `/api/assistant/run` | Run offline Socratic study assistant or configured external gateway |
| `GET` | `/api/languages` | List all 30 supported languages, BCP-47 tags, and LTR/RTL metadata |
| `POST` | `/api/translate` | Translate text into any of the 30 languages (live API with offline fallback) |
| `POST` | `/api/connectors/webhook` | Relay workspace updates to Slack or Microsoft Teams incoming webhooks |
| `POST` | `/api/connectors/notion` | Push structured notes to a Notion database/page via API token |
| `WS` | `/ws/:slug` | Bi-directional room state synchronization and WebRTC SDP/ICE signaling |

---

## Quick Start

### Prerequisites
- **Node.js** `22.x` or later
- **pnpm** `10.x` (`corepack enable`)

### 1. Install, Build & Test Everything

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
```

### 2. Run the Unified Production Server (PWA + Sync + WebRTC)

```bash
pnpm --filter @elearningpad/server start
```

- **Studio Home:** `http://127.0.0.1:4100/`
- **Live Cohort Room:** `http://127.0.0.1:4100/room/cohort-lab-01#L6`
  - Learner Join Code: `COHORT-01`
  - Tutor Reviewer Join Code: `REVIEW-01`
- **SDK Playground:** `http://127.0.0.1:4100/sdk`

### 3. Run in Development Mode (Hot Reload)

```bash
# Concurrent Fastify backend + Vite dev server
pnpm dev

# Native Mobile App (Expo — iOS Simulator, Android Emulator, or Expo Go)
pnpm dev:mobile
```

### 4. Embed AETHERPad with `@elearningpad/sdk`

```html
<script type="module">
  import { registerElearningPadElement, createElearningPadClient } from '@elearningpad/sdk';
  registerElearningPadElement();
</script>

<elearningpad-studio
  app-url="http://127.0.0.1:4100"
  room="cohort-lab-01"
  mode="pad"
  role="collaborator"
  webrtc="true"
  height="680px"
></elearningpad-studio>
```

---

## Environment Variables (Optional Enterprise Configuration)

All features operate out-of-the-box in local/offline mode without mandatory keys. Optional environment variables enable external gateways:

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PORT` | `4100` | HTTP & WebSocket server port |
| `HOST` | `127.0.0.1` | Server bind address (`0.0.0.0` for container/LAN deployments) |
| `DATA_DIR` | `./data` | Persistent room snapshot storage directory |
| `LIBRETRANSLATE_URL` | *(optional)* | Self-hosted LibreTranslate endpoint for private enterprise 30-language translation |
| `LIBRETRANSLATE_API_KEY` | *(optional)* | Optional API key for self-hosted/hosted LibreTranslate |
| `ASSISTANT_API_URL` | *(optional)* | Optional OpenAI-compatible enterprise LLM gateway URL |
| `ASSISTANT_API_KEY` | *(optional)* | Bearer key for optional external assistant gateway |

---

## Quality Assurance & Visual Verification

Every release is audited against the 20-point Release Quality Gate (`Q01–Q20`), verified in real Chrome across desktop (`1440×900`), tablet (`768×1024`), and mobile (`500×844`) viewports, and backed by automated unit & integration tests across `@elearningpad/shared`, `@elearningpad/sdk`, and `@elearningpad/server`.

- **Full Quality Gate Report:** [`docs/quality/Q01-Q20-review.md`](docs/quality/Q01-Q20-review.md)
- **Architecture Blueprint:** [`docs/architecture.md`](docs/architecture.md)
- **Visual Verification Captures:**
  - `docs/quality/01-home-desktop.png` — Studio Home & PWA Installability
  - `docs/quality/02-pad-voice-dark.png` — Collaborative Pad, Voice Hub & Dark Theme
  - `docs/quality/03-blackboard-pip.png` — Freehand Blackboard & Movable PiP Studio
  - `docs/quality/04-mobile-pad.png` — Responsive Mobile Layout
  - `docs/quality/05-dnd-people-groups.png` — Drag-and-Drop Lines & People/Group CRUD Organizer
  - `docs/quality/06-split-view-avatars.png` — Dual Split Workspace & Profile Avatars
  - `docs/quality/07-tutor-teleprompter.png` — Role-Gated Private Instructor Teleprompter
  - `docs/quality/08-meetings-connectors-video.png` — Zoom/Teams/Meet Stage, Video Player & Connectors Hub
  - `docs/quality/09-world-clock-localization.png` — 30-Language Localization, Arabic RTL Flip & Live World Clock

---

## License

Apache-2.0 / MIT — Enterprise-ready open architecture designed for clean self-hosting and institutional deployment.
