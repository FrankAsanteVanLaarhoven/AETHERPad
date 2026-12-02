import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  EyeOff,
  FlipHorizontal2,
  Lock,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  ScrollText,
  Upload,
  Volume2,
} from 'lucide-react';
import type { Participant } from '@elearningpad/shared';
import { UserAvatar } from '../../components/UserAvatar';
import { speakText } from '../../lib/speech-engine';

interface TutorTeleprompterProps {
  roomSlug: string;
  currentUser: Participant;
  participants: Participant[];
  speechRate: number;
  onAnnounce: (msg: string) => void;
}

const DEFAULT_SCRIPT = `[CUE 1 — Welcome & Goals]
Welcome everyone! Today we are exploring real-time debugging, structured SQL queries, and collaborative team workflows.
Pause for 10 seconds to let everyone check in and verify their pacing flag is Green.

[CUE 2 — Live Exercise Walkthrough]
Watch the student panel on the right — if any learner switches to Yellow or Red, pause immediately and invite them to speak or share their cell.
Key teaching point: always read Python tracebacks from the bottom line up, and always use .copy() when slicing data structures you plan to mutate.

[CUE 3 — SQL & CloudOps Demo]
Switch to Split View (Pad + Code Lab) or open the Blackboard to sketch the GROUP BY aggregation pipeline.
Ask: "What happens if we select a non-aggregated column without adding it to GROUP BY?"

[CUE 4 — Wrap-Up & Review Queue]
Remind Tutor Reviewers to approve submissions in the Review Queue and generate study flashcards for mobile review.`;

export function TutorTeleprompter({
  roomSlug,
  currentUser,
  participants,
  speechRate,
  onAnnounce,
}: TutorTeleprompterProps) {
  const isAuthorizedTutor =
    currentUser.role === 'host' || currentUser.role === 'ta' || currentUser.role === 'tutor-reviewer';

  const storageKey = `aetherpad-private-prompter:${roomSlug}`;
  const [script, setScript] = useState<string>(() => {
    try {
      return localStorage.getItem(storageKey) || DEFAULT_SCRIPT;
    } catch {
      return DEFAULT_SCRIPT;
    }
  });
  const [editing, setEditing] = useState(false);
  const [scrolling, setScrolling] = useState(false);
  const [scrollSpeed, setScrollSpeed] = useState(28);
  const [fontSize, setFontSize] = useState(22);
  const [mirrored, setMirrored] = useState(false);

  const [camActive, setCamActive] = useState(false);
  const [micMuted, setMicMuted] = useState(true);
  const [pttActive, setPttActive] = useState(false);
  const [camNotice, setCamNotice] = useState('');

  const prompterBoxRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, script);
    } catch {
      // Ignore storage quota errors
    }
  }, [script, storageKey]);

  useEffect(() => {
    if (!scrolling) return;
    const id = setInterval(() => {
      const box = prompterBoxRef.current;
      if (!box) return;
      box.scrollTop += Math.max(1, Math.round(scrollSpeed / 15));
      if (box.scrollTop + box.clientHeight >= box.scrollHeight - 2) {
        setScrolling(false);
      }
    }, 50);
    return () => clearInterval(id);
  }, [scrolling, scrollSpeed]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
      }
    };
  }, []);

  if (!isAuthorizedTutor) {
    return (
      <section className="card" style={{ padding: 'var(--space-4)', borderStyle: 'dashed' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Lock size={18} aria-hidden="true" style={{ color: 'var(--text-muted)' }} />
          <div>
            <h2 style={{ margin: 0, fontSize: '1rem' }}>Private Instructor Teleprompter (Restricted)</h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Prepared lecture scripts and presenter notes are visible only to Hosts, TAs, and Tutor Reviewers — hidden from learner accounts.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const toggleTutorCamera = async () => {
    if (camActive) {
      if (streamRef.current) {
        for (const t of streamRef.current.getTracks()) t.stop();
        streamRef.current = null;
      }
      if (videoRef.current) videoRef.current.srcObject = null;
      setCamActive(false);
      setMicMuted(true);
      setCamNotice('Tutor camera stopped.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamNotice('Camera/Mic API unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      for (const a of stream.getAudioTracks()) a.enabled = false;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCamActive(true);
      setMicMuted(true);
      setCamNotice('Tutor camera live (mic starts muted — toggle Mute or Hold to Talk).');
      onAnnounce('Started tutor self-view camera alongside private teleprompter.');
    } catch {
      setCamNotice('Camera permission declined or unavailable.');
    }
  };

  const setAudioEnabled = (enabled: boolean) => {
    if (!streamRef.current) return;
    for (const a of streamRef.current.getAudioTracks()) a.enabled = enabled;
    setMicMuted(!enabled);
  };

  const handleImportScript = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScript(reader.result);
        onAnnounce(`Loaded private lecture notes from ${file.name}.`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <section className="card" style={{ padding: 'var(--space-4)', borderColor: 'var(--accent)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.08rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScrollText size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            Private Instructor Teleprompter &amp; Live Student Monitor
            <span className="badge badge-accent">
              <EyeOff size={11} aria-hidden="true" /> Hidden from Learners
            </span>
          </h2>
          <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Stored privately on your device — never broadcast to learner screens. Stay visible on camera and watch student pacing flags while reading your script.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${editing ? 'btn-primary' : ''}`} onClick={() => setEditing((v) => !v)}>
            {editing ? 'Done Editing' : 'Edit Lecture Notes'}
          </button>
          <label className="btn btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={13} aria-hidden="true" /> Import Script
            <input type="file" accept=".txt,.md" onChange={handleImportScript} className="visually-hidden" />
          </label>
        </div>
      </div>

      {/* Teleprompter Controls */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12, padding: '8px 10px', borderRadius: 10, background: 'var(--surface-2)' }}>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setScrolling((s) => !s)}>
          {scrolling ? <Pause size={13} aria-hidden="true" /> : <Play size={13} aria-hidden="true" />}
          {scrolling ? 'Pause Scroll' : 'Auto-Scroll'}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setScrolling(false);
            if (prompterBoxRef.current) prompterBoxRef.current.scrollTop = 0;
          }}
        >
          <RotateCcw size={13} aria-hidden="true" /> Top
        </button>
        <button type="button" className={`btn btn-sm ${mirrored ? 'btn-primary' : ''}`} aria-pressed={mirrored} onClick={() => setMirrored((m) => !m)}>
          <FlipHorizontal2 size={13} aria-hidden="true" /> Mirror
        </button>
        <button type="button" className="btn btn-sm" onClick={() => speakText(script.slice(0, 600), { rate: speechRate })}>
          <Volume2 size={13} aria-hidden="true" /> Audio Cue
        </button>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem' }}>
          <span>Speed</span>
          <input type="range" min={10} max={80} value={scrollSpeed} onChange={(e) => setScrollSpeed(Number(e.target.value))} style={{ width: 80 }} />
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.78rem' }}>
          <span>Text {fontSize}px</span>
          <input type="range" min={15} max={36} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} style={{ width: 80 }} />
        </label>
      </div>

      {/* Dual Pane: Private Teleprompter Script (Left) + Tutor Camera, Mic/PTT & Live Students (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 14 }}>
        <div>
          {editing ? (
            <>
              <label htmlFor="private-prompter-editor" className="visually-hidden">Private lecture and project script</label>
              <textarea
                id="private-prompter-editor"
                className="textarea"
                style={{ minHeight: 280, fontSize: '0.92rem', lineHeight: 1.6 }}
                value={script}
                onChange={(e) => setScript(e.target.value)}
              />
            </>
          ) : (
            <div
              ref={prompterBoxRef}
              aria-label="Private teleprompter reading pane"
              style={{
                background: '#090d16',
                color: '#f8fafc',
                borderRadius: 12,
                padding: '18px 20px',
                height: 290,
                overflowY: 'auto',
                fontSize: `${fontSize}px`,
                lineHeight: 1.55,
                whiteSpace: 'pre-wrap',
                transform: mirrored ? 'scaleX(-1)' : 'none',
                border: '2px solid #334155',
              }}
            >
              {script}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {/* Tutor Self-View Camera + Mute / Push-to-Talk */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 10, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.84rem' }}>Tutor Camera &amp; Mic Control</strong>
              <span className={`badge ${camActive ? 'badge-green' : ''}`}>{camActive ? 'On Camera' : 'Camera Off'}</span>
            </div>
            <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', background: '#020617', height: 132 }}>
              <video ref={videoRef} autoPlay muted playsInline style={{ width: '100%', height: '100%', objectFit: 'cover', display: camActive ? 'block' : 'none' }} />
              {!camActive && (
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#94a3b8', fontSize: '0.8rem' }}>
                  <UserAvatar name={currentUser.name} color={currentUser.color} avatarUrl={currentUser.avatarUrl} size={42} online />
                  <span>Start Tutor Camera to stay visible while presenting</span>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className={`btn btn-sm ${camActive ? 'btn-primary' : ''}`} onClick={() => void toggleTutorCamera()}>
                {camActive ? <CameraOff size={13} aria-hidden="true" /> : <Camera size={13} aria-hidden="true" />}
                {camActive ? 'Stop Cam' : 'Start Cam'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${!micMuted ? 'btn-primary' : ''}`}
                disabled={!camActive}
                onClick={() => setAudioEnabled(micMuted)}
              >
                {micMuted ? <MicOff size={13} aria-hidden="true" /> : <Mic size={13} aria-hidden="true" />}
                {micMuted ? 'Unmute Mic' : 'Mute Mic'}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${pttActive ? 'btn-primary' : ''}`}
                disabled={!camActive}
                onPointerDown={() => {
                  setPttActive(true);
                  setAudioEnabled(true);
                }}
                onPointerUp={() => {
                  setPttActive(false);
                  setAudioEnabled(false);
                }}
                onPointerLeave={() => {
                  if (pttActive) {
                    setPttActive(false);
                    setAudioEnabled(false);
                  }
                }}
              >
                Hold to Talk
              </button>
            </div>
            {camNotice && <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{camNotice}</span>}
          </div>

          {/* Live Visible Student Strip with Profile Avatars */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 10, background: 'var(--surface-2)' }}>
            <strong style={{ fontSize: '0.82rem', display: 'block', marginBottom: 8 }}>
              Visible Students &amp; Live Pacing ({participants.length})
            </strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(135px, 1fr))', gap: 6 }}>
              {participants.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 8px',
                    borderRadius: 8,
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <UserAvatar name={p.name} color={p.color} avatarUrl={p.avatarUrl} size={28} online={p.online} sticky={p.sticky} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.name}
                    </div>
                    <span className={`badge ${p.sticky === 'red' ? 'badge-red' : p.sticky === 'yellow' ? 'badge-yellow' : 'badge-green'}`} style={{ fontSize: '0.66rem', padding: '0 5px' }}>
                      {p.sticky}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
