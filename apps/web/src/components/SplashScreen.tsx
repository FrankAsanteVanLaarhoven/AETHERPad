import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Code2, PenTool, Radio, Sparkles } from 'lucide-react';

interface SplashScreenProps {
  ready: boolean;
  onComplete: () => void;
}

const STEPS = [
  'Initializing AETHERPad Studio…',
  'Verifying workspace session…',
  'Preparing collaborative sync & offline cache…',
  'Workspace ready',
];

export function SplashScreen({ ready, onComplete }: SplashScreenProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const [minElapsed, setMinElapsed] = useState(false);
  const [exiting, setExiting] = useState(false);
  const completedRef = useRef(false);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const finish = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  const triggerExit = useCallback(() => {
    if (exiting || completedRef.current) return;
    if (reducedMotion) {
      finish();
      return;
    }
    setExiting(true);
    window.setTimeout(finish, 340);
  }, [exiting, finish, reducedMotion]);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStepIdx(1), reducedMotion ? 80 : 320);
    const t2 = window.setTimeout(() => setStepIdx(2), reducedMotion ? 160 : 760);
    const t3 = window.setTimeout(() => {
      setStepIdx(3);
      setMinElapsed(true);
    }, reducedMotion ? 320 : 1280);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [reducedMotion]);

  useEffect(() => {
    if (ready && minElapsed) {
      const doneTimer = window.setTimeout(() => triggerExit(), reducedMotion ? 40 : 220);
      return () => window.clearTimeout(doneTimer);
    }
  }, [ready, minElapsed, triggerExit, reducedMotion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [triggerExit]);

  const progressValue = ready && minElapsed ? 100 : Math.min(92, (stepIdx + 1) * 28);

  return (
    <div
      className={`splash-screen${exiting ? ' splash-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Launching AETHERPad"
    >
      <div className="splash-aurora" aria-hidden="true" />
      <div className="splash-grid-bg" aria-hidden="true" />

      <div className="splash-card">
        <div className="splash-emblem" aria-hidden="true">
          <svg viewBox="0 0 64 64" width="76" height="76" className="splash-svg">
            <defs>
              <linearGradient id="splash-ap-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#4f46e5" />
                <stop offset="100%" stopColor="#0d9488" />
              </linearGradient>
            </defs>
            <rect x="4" y="4" width="56" height="56" rx="14" fill="url(#splash-ap-bg)" />
            <rect className="splash-bar splash-bar-1" x="14" y="16" width="22" height="5" rx="2.5" fill="#fef08a" />
            <rect className="splash-bar splash-bar-2" x="14" y="25" width="36" height="5" rx="2.5" fill="#ffffff" />
            <rect className="splash-bar splash-bar-3" x="14" y="34" width="28" height="5" rx="2.5" fill="#a7f3d0" />
            <circle className="splash-check-ring" cx="46" cy="44" r="7" fill="#ffffff" />
            <path
              className="splash-check-mark"
              d="M43 44l2 2 4-4"
              stroke="#4f46e5"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </svg>
        </div>

        <span className="badge badge-accent splash-pill">
          <Sparkles size={12} aria-hidden="true" /> Collaborative Learning &amp; Engineering Studio
        </span>

        <p className="splash-wordmark">AETHERPad</p>
        <p className="splash-tagline">
          Real-time Collaborative Pad, Freehand Blackboard, Code Lab &amp; Live PiP Studio
        </p>

        <div className="splash-capabilities" aria-hidden="true">
          <span className="badge"><PenTool size={11} /> Blackboard</span>
          <span className="badge"><Code2 size={11} /> Python / SQL / DevOps</span>
          <span className="badge"><AudioLines size={11} /> Voice STT / TTS</span>
          <span className="badge"><Radio size={11} /> WebRTC Live</span>
        </div>

        <div className="splash-progress-wrap">
          <progress
            className="splash-progress"
            max={100}
            value={progressValue}
            aria-label="Application startup progress"
          />
          <p className="splash-status">{STEPS[stepIdx]}</p>
        </div>

        <button
          type="button"
          className="btn btn-sm btn-ghost splash-skip-btn"
          onClick={triggerExit}
        >
          Skip intro
        </button>
      </div>
    </div>
  );
}
