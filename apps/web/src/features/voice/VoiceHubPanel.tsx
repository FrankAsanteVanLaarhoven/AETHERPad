import { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Ear,
  Mic,
  MicOff,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { RoomState } from '@elearningpad/shared';
import {
  createSpeechRecognizer,
  isSTTSupported,
  isTTSSupported,
  listSpeechVoices,
  parseVoiceCommand,
  speakText,
  stopSpeaking,
  type VoiceCommandAction,
} from '../../lib/speech-engine';

interface VoiceHubPanelProps {
  room: RoomState;
  reactToSpeech: boolean;
  speechToSpeech: boolean;
  speechRate: number;
  onToggleReactToSpeech: (enabled: boolean) => void;
  onToggleSpeechToSpeech: (enabled: boolean) => void;
  onChangeSpeechRate: (rate: number) => void;
  onExecuteVoiceCommand: (cmd: VoiceCommandAction, rawTranscript: string) => void;
  onDictateToPad: (text: string) => void;
  onAnnounce: (msg: string) => void;
}

export function VoiceHubPanel({
  room,
  reactToSpeech,
  speechToSpeech,
  speechRate,
  onToggleReactToSpeech,
  onToggleSpeechToSpeech,
  onChangeSpeechRate,
  onExecuteVoiceCommand,
  onDictateToPad,
  onAnnounce,
}: VoiceHubPanelProps) {
  const [listening, setListening] = useState(false);
  const [listenMode, setListenMode] = useState<'commands' | 'dictate' | 'conversation'>('commands');
  const [transcript, setTranscript] = useState('');
  const [lastActionNote, setLastActionNote] = useState('');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const recognizerRef = useRef<ReturnType<typeof createSpeechRecognizer>>(null);

  const sttReady = isSTTSupported();
  const ttsReady = isTTSSupported();

  useEffect(() => {
    const loadVoices = () => {
      const v = listSpeechVoices();
      setVoices(v);
      if (!selectedVoice && v[0]) setSelectedVoice(v[0].name);
    };
    loadVoices();
    if (ttsReady) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    return () => {
      recognizerRef.current?.stop();
    };
  }, [ttsReady]);

  const handleFinalTranscript = (text: string) => {
    setTranscript(text);
    if (listenMode === 'dictate') {
      onDictateToPad(text);
      setLastActionNote(`Dictated line to Pad: "${text}"`);
      if (reactToSpeech) {
        speakText('Added dictated note to pad.', { rate: speechRate, voiceName: selectedVoice });
      }
      return;
    }
    if (listenMode === 'conversation') {
      onExecuteVoiceCommand({ type: 'ask-assistant', text }, text);
      setLastActionNote(`Conversational STS sent: "${text}"`);
      return;
    }
    const parsed = parseVoiceCommand(text);
    onExecuteVoiceCommand(parsed, text);
    setLastActionNote(`Voice command (${parsed.type}): "${text}"`);
  };

  const toggleListening = () => {
    if (listening) {
      recognizerRef.current?.stop();
      setListening(false);
      onAnnounce('Stopped voice microphone.');
      return;
    }
    const rec = createSpeechRecognizer({
      continuous: true,
      onTranscript: (text, isFinal) => {
        setTranscript(text);
        if (isFinal) handleFinalTranscript(text);
      },
      onError: (err) => {
        setLastActionNote(`Microphone notice: ${err}. You can still use Voice Command buttons below.`);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) {
      setLastActionNote('Browser SpeechRecognition API unavailable — use quick voice command triggers or TTS Read Aloud below.');
      return;
    }
    recognizerRef.current = rec;
    rec.start();
    setListening(true);
    onAnnounce(`Voice activation listening in ${listenMode} mode.`);
  };

  const readPadAloud = () => {
    const summary = `${room.title}. ${room.lines.map((l) => `Line ${l.lineNumber}: ${l.text}`).join('. ')}`;
    setSpeaking(true);
    const ok = speakText(summary, {
      rate: speechRate,
      voiceName: selectedVoice,
      onEnd: () => setSpeaking(false),
    });
    if (!ok) {
      setSpeaking(false);
      setLastActionNote('Speech synthesis unavailable in this browser.');
    }
  };

  const triggerSampleCommand = (phrase: string) => {
    setTranscript(phrase);
    const parsed = parseVoiceCommand(phrase);
    onExecuteVoiceCommand(parsed, phrase);
    setLastActionNote(`Executed voice phrase: "${phrase}"`);
    if (reactToSpeech) {
      speakText(`Executed ${phrase}`, { rate: speechRate, voiceName: selectedVoice });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.9rem' }}>
          <AudioLines size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--accent)' }} />
          Voice Accessibility (STT / TTS / STS)
        </strong>
        <span className={`badge ${listening ? 'badge-red' : 'badge-green'}`}>
          {listening ? 'Listening' : sttReady ? 'Voice Ready' : 'TTS Ready'}
        </span>
      </div>

      {/* Mode Selector for Microphone */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
        <button
          type="button"
          className={`btn btn-sm ${listenMode === 'commands' ? 'btn-primary' : ''}`}
          onClick={() => setListenMode('commands')}
        >
          Commands
        </button>
        <button
          type="button"
          className={`btn btn-sm ${listenMode === 'dictate' ? 'btn-primary' : ''}`}
          onClick={() => setListenMode('dictate')}
        >
          Dictate Pad
        </button>
        <button
          type="button"
          className={`btn btn-sm ${listenMode === 'conversation' ? 'btn-primary' : ''}`}
          onClick={() => setListenMode('conversation')}
        >
          Speech-to-Speech
        </button>
      </div>

      <button
        type="button"
        className={`btn ${listening ? '' : 'btn-primary'}`}
        onClick={toggleListening}
        aria-pressed={listening}
      >
        {listening ? <MicOff size={15} aria-hidden="true" /> : <Mic size={15} aria-hidden="true" />}
        {listening ? 'Stop Voice Activation' : `Start Voice (${listenMode === 'dictate' ? 'STT Dictation' : listenMode === 'conversation' ? 'STS Conversation' : 'Hands-Free'})`}
      </button>

      {transcript && (
        <div style={{ padding: 8, borderRadius: 8, background: 'var(--surface-2)', fontSize: '0.8rem' }}>
          <strong>Live Transcript (ASR/STT):</strong> {transcript}
        </div>
      )}

      {/* Toggles: Speech-to-Speech + React-to-Speech */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.82rem' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={speechToSpeech}
            onChange={(e) => onToggleSpeechToSpeech(e.target.checked)}
          />
          <span><strong>Speech-to-Speech (STS):</strong> Auto-speak tutor &amp; assistant replies</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={reactToSpeech}
            onChange={(e) => onToggleReactToSpeech(e.target.checked)}
          />
          <span><strong>React-to-Speech:</strong> Speak pacing flags, tutor reviews &amp; room reactions</span>
        </label>
      </div>

      {/* Text-to-Speech (TTS) Read-Aloud Controls */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <strong style={{ fontSize: '0.82rem' }}>
          <Ear size={14} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 5 }} />
          Text-to-Speech (TTS) &amp; Read Aloud
        </strong>

        {voices.length > 0 && (
          <div>
            <label htmlFor="tts-voice-select" className="visually-hidden">Speech synthesis voice</label>
            <select
              id="tts-voice-select"
              className="select"
              value={selectedVoice}
              onChange={(e) => setSelectedVoice(e.target.value)}
            >
              {voices.slice(0, 20).map((v) => (
                <option key={v.name} value={v.name}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
          <label htmlFor="tts-rate">Speed ({speechRate.toFixed(1)}x)</label>
          <input
            id="tts-rate"
            type="range"
            min={0.7}
            max={1.8}
            step={0.1}
            value={speechRate}
            onChange={(e) => onChangeSpeechRate(Number(e.target.value))}
            style={{ flex: 1 }}
          />
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="btn btn-sm btn-primary" style={{ flex: 1 }} onClick={readPadAloud} disabled={!ttsReady}>
            <Volume2 size={14} aria-hidden="true" /> Read Pad Aloud
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
            }}
            aria-label="Stop speech output"
          >
            {speaking ? <Square size={13} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />} Stop
          </button>
        </div>
      </div>

      {/* Quick Accessible Voice Command Triggers */}
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10 }}>
        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--text-muted)', display: 'block', marginBottom: 6 }}>
          Supported Voice Commands (or tap to trigger):
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {[
            'Switch to blackboard',
            'Switch to code lab',
            'Open picture in picture',
            'Set sticky yellow',
            'Start timer',
            'Add note Verified voice dictation in live session',
          ].map((phrase) => (
            <button
              key={phrase}
              type="button"
              className="btn btn-sm"
              style={{ fontSize: '0.73rem' }}
              onClick={() => triggerSampleCommand(phrase)}
            >
              &ldquo;{phrase}&rdquo;
            </button>
          ))}
        </div>
      </div>

      {lastActionNote && (
        <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>{lastActionNote}</p>
      )}
    </div>
  );
}
