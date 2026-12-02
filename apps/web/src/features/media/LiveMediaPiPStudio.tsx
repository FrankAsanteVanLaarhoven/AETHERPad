import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Circle,
  Download,
  ExternalLink,
  GripHorizontal,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  Pause,
  Play,
  Square,
  Video,
  X,
} from 'lucide-react';

export interface RecordingClip {
  id: string;
  label: string;
  url: string;
  source: 'camera' | 'screen';
  durationSec: number;
  createdAt: string;
}

interface LiveMediaPiPStudioProps {
  open: boolean;
  roomSlug: string;
  initialAction?: 'camera' | 'screen' | null;
  onClearInitialAction?: () => void;
  onRecordingSaved?: (clip: RecordingClip) => void;
  onClose: () => void;
  onAnnounce: (msg: string) => void;
}

export function LiveMediaPiPStudio({
  open,
  roomSlug,
  initialAction,
  onClearInitialAction,
  onRecordingSaved,
  onClose,
  onAnnounce,
}: LiveMediaPiPStudioProps) {
  const [pos, setPos] = useState({ x: 24, y: 120 });
  const [size, setSize] = useState<'compact' | 'medium' | 'large'>('medium');
  const [minimized, setMinimized] = useState(false);
  const [sourceMode, setSourceMode] = useState<'idle' | 'camera' | 'screen'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [pttHolding, setPttHolding] = useState(false);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [statusNote, setStatusNote] = useState('Drag the top bar to place this PiP window anywhere on screen.');
  const [clips, setClips] = useState<RecordingClip[]>([]);
  const [previewClipUrl, setPreviewClipUrl] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const widthMap = { compact: 290, medium: 380, large: 500 };
  const panelWidth = widthMap[size];

  useEffect(() => {
    if (!recording || paused) return;
    const id = setInterval(() => setRecSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [recording, paused]);

  useEffect(() => {
    if (!open || !initialAction) return;
    if (initialAction === 'camera') void startCamera();
    if (initialAction === 'screen') void startScreen();
    onClearInitialAction?.();
  }, [open, initialAction]);

  useEffect(() => {
    return () => {
      stopAllStreams();
    };
  }, []);

  const stopAllStreams = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setSourceMode('idle');
    setRecording(false);
    setPaused(false);
  };

  const applyAudioEnabled = (enabled: boolean) => {
    if (!streamRef.current) return;
    for (const track of streamRef.current.getAudioTracks()) {
      track.enabled = enabled;
    }
  };

  const attachStream = (stream: MediaStream, mode: 'camera' | 'screen') => {
    stopAllStreams();
    streamRef.current = stream;
    setSourceMode(mode);
    setMicMuted(false);
    setPreviewClipUrl(null);
    if (videoRef.current) {
      videoRef.current.srcObject = stream;
    }
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        stopAllStreams();
        setStatusNote('Capture stream ended.');
      };
    }
  };

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusNote('Camera & Mic API is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      attachStream(stream, 'camera');
      setStatusNote('Live Camera + Mic active — drag PiP anywhere or click Record.');
      onAnnounce('Started camera and microphone in Picture-in-Picture studio.');
    } catch {
      setStatusNote('Camera/microphone permission declined or no camera detected.');
    }
  };

  const startScreen = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      setStatusNote('Screen capture API is unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      attachStream(stream, 'screen');
      setStatusNote('Live Screen Presentation active — click Record to save screen recording.');
      onAnnounce('Started screen capture in Picture-in-Picture studio.');
    } catch {
      setStatusNote('Screen capture cancelled or denied.');
    }
  };

  const toggleMic = () => {
    const nextMuted = !micMuted;
    setMicMuted(nextMuted);
    applyAudioEnabled(!nextMuted);
    onAnnounce(nextMuted ? 'Microphone muted.' : 'Microphone unmuted.');
  };

  const openNativePiP = async () => {
    const vid = videoRef.current;
    if (!vid || !streamRef.current) {
      setStatusNote('Start Camera or Screen first to pop out OS Picture-in-Picture.');
      return;
    }
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (typeof vid.requestPictureInPicture === 'function') {
        await vid.requestPictureInPicture();
        setStatusNote('Popped out into OS-level floating Picture-in-Picture window.');
      } else {
        setStatusNote('OS Picture-in-Picture unsupported here — use the draggable window.');
      }
    } catch {
      setStatusNote('Could not enter OS PiP; continue using draggable in-app PiP.');
    }
  };

  const startRecording = () => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setStatusNote('Start Camera or Screen before clicking Record.');
      return;
    }
    const activeSource: 'camera' | 'screen' = sourceMode === 'screen' ? 'screen' : 'camera';
    chunksRef.current = [];
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const label = `${roomSlug}-${activeSource}-${new Date().toLocaleTimeString().replace(/[:\s]/g, '-')}.webm`;
      const clip: RecordingClip = {
        id: `clip-${Date.now()}`,
        label,
        url,
        source: activeSource,
        durationSec: recSec,
        createdAt: new Date().toLocaleTimeString(),
      };
      setClips((prev) => [clip, ...prev]);
      onRecordingSaved?.(clip);
      setRecording(false);
      setPaused(false);
      setRecSec(0);
      setStatusNote(`Saved ${activeSource} recording — click Play or Save below, or open Meetings & Share.`);
      onAnnounce('Recording saved and ready for playback or download.');
    };
    recorderRef.current = recorder;
    recorder.start(500);
    setRecSec(0);
    setRecording(true);
    setPaused(false);
    setStatusNote(`Recording ${activeSource} live…`);
  };

  const togglePauseRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    if (rec.state === 'recording') {
      rec.pause();
      setPaused(true);
    } else if (rec.state === 'paused') {
      rec.resume();
      setPaused(false);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const snapToCorner = (corner: 'tl' | 'tr' | 'bl' | 'br') => {
    const margin = 16;
    const maxX = Math.max(margin, window.innerWidth - panelWidth - margin);
    const maxY = Math.max(64, window.innerHeight - 390);
    if (corner === 'tl') setPos({ x: margin, y: 72 });
    if (corner === 'tr') setPos({ x: maxX, y: 72 });
    if (corner === 'bl') setPos({ x: margin, y: maxY });
    if (corner === 'br') setPos({ x: maxX, y: maxY });
  };

  const onHeaderPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
  };

  const onHeaderPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const nextX = Math.min(Math.max(8, drag.origX + (e.clientX - drag.startX)), Math.max(8, window.innerWidth - 180));
    const nextY = Math.min(Math.max(8, drag.origY + (e.clientY - drag.startY)), Math.max(8, window.innerHeight - 80));
    setPos({ x: nextX, y: nextY });
  };

  if (!open) return null;

  return (
    <section
      aria-label="Movable Picture-in-Picture Presentation, Camera, Mic and Recording Studio"
      style={{
        position: 'fixed',
        left: pos.x,
        top: pos.y,
        width: minimized ? 260 : Math.min(panelWidth, window.innerWidth - 16),
        zIndex: 95,
        background: 'var(--surface)',
        border: '1px solid var(--border-strong)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: '0 14px 38px rgba(15, 23, 42, 0.36)',
        overflow: 'hidden',
      }}
    >
      <div
        onPointerDown={onHeaderPointerDown}
        onPointerMove={onHeaderPointerMove}
        onPointerUp={() => { dragRef.current = null; }}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          padding: '8px 10px',
          background: 'var(--surface-2)',
          borderBottom: '1px solid var(--border)',
          cursor: 'grab',
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 700 }}>
          <GripHorizontal size={15} aria-hidden="true" />
          <span>PiP &amp; Recorder</span>
          {recording && (
            <span className="badge badge-red mono">
              <Circle size={8} fill="currentColor" aria-hidden="true" />
              {String(Math.floor(recSec / 60)).padStart(2, '0')}:{String(recSec % 60).padStart(2, '0')}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', gap: 2 }}>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ minHeight: 26, padding: '2px 5px' }}
            onClick={() => setSize((s) => (s === 'compact' ? 'medium' : s === 'medium' ? 'large' : 'compact'))}
            aria-label="Resize PiP window"
          >
            <Maximize2 size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ minHeight: 26, padding: '2px 5px' }}
            onClick={() => setMinimized((m) => !m)}
            aria-label={minimized ? 'Expand PiP window' : 'Minimize PiP window'}
          >
            <Minimize2 size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ minHeight: 26, padding: '2px 5px' }}
            onClick={() => {
              stopAllStreams();
              onClose();
            }}
            aria-label="Close PiP studio"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {!minimized && (
        <div style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', background: '#020617', aspectRatio: '16 / 9' }}>
            {previewClipUrl ? (
              <video src={previewClipUrl} controls style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            ) : (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  muted
                  playsInline
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: sourceMode === 'idle' ? 'none' : 'block' }}
                />
                {sourceMode === 'idle' && (
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '0.8rem', padding: 12, textAlign: 'center', gap: 6 }}>
                    <Video size={26} aria-hidden="true" />
                    <span>Click Camera or Screen below to present &amp; record</span>
                  </div>
                )}
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${sourceMode === 'camera' ? 'btn-primary' : ''}`} onClick={() => void startCamera()}>
              <Camera size={13} aria-hidden="true" /> Camera
            </button>
            <button type="button" className={`btn btn-sm ${sourceMode === 'screen' ? 'btn-primary' : ''}`} onClick={() => void startScreen()}>
              <Monitor size={13} aria-hidden="true" /> Screen
            </button>
            <button
              type="button"
              className={`btn btn-sm ${!micMuted && sourceMode !== 'idle' ? 'btn-primary' : ''}`}
              disabled={sourceMode === 'idle'}
              onClick={toggleMic}
              aria-pressed={!micMuted}
            >
              {micMuted ? <MicOff size={13} aria-hidden="true" /> : <Mic size={13} aria-hidden="true" />}
              {micMuted ? 'Muted' : 'Mic On'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${pttHolding ? 'btn-primary' : ''}`}
              disabled={sourceMode === 'idle'}
              onPointerDown={() => {
                setPttHolding(true);
                setMicMuted(false);
                applyAudioEnabled(true);
              }}
              onPointerUp={() => {
                setPttHolding(false);
                setMicMuted(true);
                applyAudioEnabled(false);
              }}
              onPointerLeave={() => {
                if (pttHolding) {
                  setPttHolding(false);
                  setMicMuted(true);
                  applyAudioEnabled(false);
                }
              }}
            >
              Hold to Talk
            </button>
            <button type="button" className="btn btn-sm" onClick={() => void openNativePiP()} title="Pop out OS Picture-in-Picture">
              <ExternalLink size={13} aria-hidden="true" /> OS PiP
            </button>
          </div>

          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', alignItems: 'center' }}>
            {!recording ? (
              <button type="button" className="btn btn-sm btn-primary" disabled={sourceMode === 'idle'} onClick={startRecording}>
                <Circle size={12} fill="currentColor" aria-hidden="true" /> Record {sourceMode === 'screen' ? 'Screen' : 'Video'}
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-sm" onClick={togglePauseRecording}>
                  {paused ? <Play size={12} aria-hidden="true" /> : <Pause size={12} aria-hidden="true" />}
                  {paused ? 'Resume' : 'Pause'}
                </button>
                <button type="button" className="btn btn-sm btn-primary" onClick={stopRecording}>
                  <Square size={12} aria-hidden="true" /> Stop &amp; Save
                </button>
              </>
            )}
            {sourceMode !== 'idle' && (
              <button type="button" className="btn btn-sm" onClick={stopAllStreams}>
                Stop Feed
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap', fontSize: '0.72rem' }}>
            <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>Place:</span>
            <button type="button" className="btn btn-sm" style={{ minHeight: 24, padding: '1px 6px', fontSize: '0.7rem' }} onClick={() => snapToCorner('tl')}>Top-Left</button>
            <button type="button" className="btn btn-sm" style={{ minHeight: 24, padding: '1px 6px', fontSize: '0.7rem' }} onClick={() => snapToCorner('tr')}>Top-Right</button>
            <button type="button" className="btn btn-sm" style={{ minHeight: 24, padding: '1px 6px', fontSize: '0.7rem' }} onClick={() => snapToCorner('bl')}>Bottom-Left</button>
            <button type="button" className="btn btn-sm" style={{ minHeight: 24, padding: '1px 6px', fontSize: '0.7rem' }} onClick={() => snapToCorner('br')}>Bottom-Right</button>
          </div>

          <p style={{ margin: 0, fontSize: '0.74rem', color: 'var(--text-muted)' }}>{statusNote}</p>

          {clips.length > 0 && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
              <strong style={{ fontSize: '0.76rem' }}>Saved Recordings ({clips.length})</strong>
              {clips.map((clip) => (
                <div key={clip.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 5, fontSize: '0.74rem', background: 'var(--surface-2)', padding: '5px 8px', borderRadius: 6 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>{clip.label}</span>
                  <button type="button" className="btn btn-sm" style={{ minHeight: 24, padding: '2px 6px' }} onClick={() => setPreviewClipUrl(clip.url)}>
                    Play
                  </button>
                  <a href={clip.url} download={clip.label} className="btn btn-sm btn-primary" style={{ minHeight: 24, padding: '2px 7px' }}>
                    <Download size={12} aria-hidden="true" />
                  </a>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
