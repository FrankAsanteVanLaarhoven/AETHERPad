# AETHERPad Architecture

## Overview

AETHERPad is organized as a TypeScript monorepo sharing domain types, offline intelligence utilities, and the real-time WebSocket + WebRTC SDK across the server, PWA web studio, and mobile companion app.

```text
AETHERPad/
├── packages/
│   ├── shared/   # Domain types, workspace templates, role permissions, offline assistant
│   └── sdk/      # REST/WS client, WebRTCMeshManager, <elearningpad-studio>, PluginRegistry
├── apps/
│   ├── server/   # Fastify + WebSocket sync + WebRTC SDP/ICE signaling + static PWA + HTTP 404
│   ├── web/      # React 19 + Vite PWA (Pad, Blackboard, Code Lab, Tutor/Review, Voice, PiP, PM)
│   └── mobile/   # Expo React Native companion app
└── docs/
    ├── architecture.md
    └── quality/  # Release verification records & screenshots
```

## Real-Time Transport & Media

1. **WebSocket Room Sync (`/ws/:slug`)**: Synchronizes pad lines, drag-and-drop ordering, people/groups, exercise responses, tutor reviews, blackboard strokes, canvas cards, notebook cells, kanban cards, polls, timers, and chat with atomic disk persistence.
2. **WebRTC Signaling & P2P Mesh**: Relays SDP offers/answers and ICE candidates for direct peer-to-peer audio/video/screen streams and `RTCDataChannel` messaging.
3. **Movable PiP & Local Media Recording**: Uses browser `getUserMedia`, `getDisplayMedia`, `requestPictureInPicture`, and `MediaRecorder` for camera and screen recordings with `.webm` export.
4. **Voice Accessibility**: Integrates Web Speech API `SpeechRecognition` (STT/ASR) and `SpeechSynthesis` (TTS) for voice commands, dictation, Speech-to-Speech tutoring, and React-to-Speech cues.
