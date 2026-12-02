import type { StickyStatus, WorkspaceMode } from '@elearningpad/shared';

export interface VoiceCommandAction {
  type:
    | 'switch-mode'
    | 'set-sticky'
    | 'add-note'
    | 'ask-assistant'
    | 'read-pad'
    | 'stop-speaking'
    | 'open-pip'
    | 'start-timer'
    | 'unknown';
  mode?: WorkspaceMode;
  sticky?: StickyStatus;
  text?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function isSTTSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as Record<string, unknown>;
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isTTSSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function createSpeechRecognizer(options: {
  lang?: string;
  continuous?: boolean;
  onTranscript: (text: string, isFinal: boolean) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionLike | null {
  if (!isSTTSupported()) return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = options.lang ?? 'en-US';
  rec.continuous = options.continuous ?? true;
  rec.interimResults = true;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const text = res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalText += text;
      } else {
        interim += text;
      }
    }
    if (finalText.trim()) {
      options.onTranscript(finalText.trim(), true);
    } else if (interim.trim()) {
      options.onTranscript(interim.trim(), false);
    }
  };

  rec.onerror = (e) => options.onError?.(e.error || 'Speech recognition error');
  rec.onend = () => options.onEnd?.();
  return rec;
}

export function speakText(
  text: string,
  opts?: { rate?: number; pitch?: number; lang?: string; voiceName?: string; onEnd?: () => void }
): boolean {
  if (!isTTSSupported() || !text.trim()) return false;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = opts?.rate ?? 1.0;
  utterance.pitch = opts?.pitch ?? 1.0;
  if (opts?.lang) utterance.lang = opts.lang;
  if (opts?.voiceName) {
    const match = window.speechSynthesis.getVoices().find((v) => v.name === opts.voiceName);
    if (match) utterance.voice = match;
  }
  utterance.onend = () => opts?.onEnd?.();
  window.speechSynthesis.speak(utterance);
  return true;
}

export function stopSpeaking(): void {
  if (isTTSSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function listSpeechVoices(): SpeechSynthesisVoice[] {
  if (!isTTSSupported()) return [];
  return window.speechSynthesis.getVoices();
}

export function parseVoiceCommand(rawTranscript: string): VoiceCommandAction {
  const cleaned = rawTranscript.trim();
  const lower = cleaned.toLowerCase();

  if (/^(stop speaking|quiet|mute speech|be quiet)/.test(lower)) {
    return { type: 'stop-speaking' };
  }
  if (/read (the )?(pad|notes|aloud)/.test(lower)) {
    return { type: 'read-pad' };
  }
  if (/(open|show|start).*(picture in picture|pip|camera|recording|present)/.test(lower)) {
    return { type: 'open-pip' };
  }
  if (/start (the )?timer/.test(lower)) {
    return { type: 'start-timer' };
  }
  if (/(switch|open|go) to (blackboard|board|canvas|drawing)/.test(lower)) {
    return { type: 'switch-mode', mode: 'canvas' };
  }
  if (/(switch|open|go) to (code|lab|workbench|notebook|sql|terminal)/.test(lower)) {
    return { type: 'switch-mode', mode: 'ide' };
  }
  if (/(switch|open|go) to (pad|notes|document)/.test(lower)) {
    return { type: 'switch-mode', mode: 'pad' };
  }
  if (/(switch|open|go) to (tutor|review|poll|flashcards)/.test(lower)) {
    return { type: 'switch-mode', mode: 'tutor' };
  }
  if (/(switch|open|go) to (kanban|sprint|tasks|pm)/.test(lower)) {
    return { type: 'switch-mode', mode: 'pm' };
  }
  if (/(sticky|flag|status).*green/.test(lower)) {
    return { type: 'set-sticky', sticky: 'green' };
  }
  if (/(sticky|flag|status).*yellow/.test(lower)) {
    return { type: 'set-sticky', sticky: 'yellow' };
  }
  if (/(sticky|flag|status).*(red|help)/.test(lower)) {
    return { type: 'set-sticky', sticky: 'red' };
  }
  const noteMatch = cleaned.match(/^(?:add note|dictate|write line|note)\s*:?\s+(.+)$/i);
  if (noteMatch) {
    return { type: 'add-note', text: noteMatch[1].trim() };
  }
  const askMatch = cleaned.match(/^(?:ask tutor|ask assistant|explain|help me with)\s*:?\s+(.+)$/i);
  if (askMatch) {
    return { type: 'ask-assistant', text: askMatch[1].trim() };
  }
  return { type: 'unknown', text: cleaned };
}
