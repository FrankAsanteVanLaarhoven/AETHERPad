# AETHERPad

**Real-time collaborative learning, research, blackboard, code lab, and live streaming studio** — built as an offline-first PWA web app, WebRTC real-time server, embeddable TypeScript SDK, and mobile companion app.

## Core Capabilities

- **Collaborative Pad with Drag-and-Drop & Grouping (`apps/web/src/features/pad`)**
  - Author-color-coded lines with `#L<n>` deep links, drag-and-drop line reordering + ↑/↓/duplicate/delete CRUD, author group view, instructor line locking, Time Slider revision replay, starred checkpoints, and Markdown export.
  - **People & Cohort Group Organizer**: Full CRUD for participants and team/breakout groups with drag-and-drop assignment across groups and CSV export.
  - **Collision-Free Exercise Grid** with inline **Tutor Reviewer** approval, revision requests, and rubric feedback.
- **Full Freehand Blackboard & Spatial Canvas (`apps/web/src/features/canvas`)**
  - Interactive HTML5 `<canvas>` freehand drawing & handwriting layer supporting Chalk, Pen, Highlighter, and Eraser across Blackboard, Whiteboard, and Dot-Grid surfaces, plus undo, clear, and PNG export.
  - Combined with draggable sticky notes, cloud architecture nodes, code cards, frames, smart connectors, and dot voting.
- **4-Pane Code & Data Workbench + Interactive Notebooks (`apps/web/src/features/ide`)**
  - File explorer, editor, live **Variable Explorer**, SQL schema & sortable query grids, and `.ipynb` multi-language notebooks.
  - Isolated browser Python (WebAssembly + offline fallback), in-browser SQL engine over live room tables (`attendance`, `workshop_roster`, `sprint_tasks`, `experiments`), isolated JS Web Worker, and DevOps/CloudOps terminal (`kubectl`, `docker`, `terraform`, `git`, `helm`, `aws`, `gcloud`).
- **Voice Activation & Speech Accessibility (`apps/web/src/features/voice`)**
  - Hands-free **Voice Commands**, **Speech-to-Text (STT / ASR)** dictation directly into the Pad, **Text-to-Speech (TTS)** read-aloud with voice/speed controls, **Speech-to-Speech (STS)** conversational tutoring, and **React-to-Speech** live announcements.
- **Movable Picture-in-Picture (PiP) Presentation, Camera & Screen Recording Studio (`apps/web/src/features/media`)**
  - Floating PiP studio draggable anywhere on screen with corner snap presets, resize/minimize, OS-level Picture-in-Picture pop-out, live Camera & Screen capture, and `MediaRecorder` `.webm` video capture with instant download.
- **Tutor & Reviewer Cockpit + Team Sprint Board (`apps/web/src/features/tutor`, `apps/web/src/features/pm`)**
  - Dedicated **Tutor Reviewer** role & rubric evaluation queue, Green/Yellow/Red pacing flags, synchronized workshop timer, live polls, breakout sub-pads with 1-click merge, spaced-repetition flashcards, QR/role invites, and drag-and-drop Kanban board.
- **WebRTC, PWA, Mobile Companion & Embeddable SDK (`packages/sdk`, `apps/server`, `apps/mobile`)**
  - Built-in Fastify WebSocket room sync + WebRTC SDP/ICE signaling hub, P2P DataChannels, `<elearningpad-studio>` Web Component, Plugin Registry, installable PWA, and Expo React Native mobile companion app.

## Quick Start

```bash
pnpm install
pnpm build
pnpm test

# Start the unified server (PWA + Sync + WebRTC signaling) on http://127.0.0.1:4100:
pnpm --filter @elearningpad/server start

# Or run server + Vite dev server concurrently:
pnpm dev
```

- **Studio Home:** `http://127.0.0.1:4100/`
- **Flagship Workshop Room:** `http://127.0.0.1:4100/room/cohort-lab-01#L6` (Join codes: `COHORT-01` for learners, `REVIEW-01` for Tutor Reviewers)
- **SDK Playground:** `http://127.0.0.1:4100/sdk`
- **Mobile Companion:** `pnpm dev:mobile`
