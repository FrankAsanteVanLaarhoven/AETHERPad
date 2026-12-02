import { useEffect } from 'react';
import { ArrowLeft, Compass, GraduationCap } from 'lucide-react';

interface NotFoundPageProps {
  pathname: string;
  onNavigate: (path: string) => void;
}

export function NotFoundPage({ pathname, onNavigate }: NotFoundPageProps) {
  useEffect(() => {
    document.title = 'Page Not Found (404) | AETHERPad';
  }, []);

  return (
    <main
      id="main-content"
      className="container"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: 16,
        padding: '32px 16px',
      }}
    >
      <img src="/favicon.svg" alt="" width={54} height={54} />
      <span className="badge badge-yellow mono">HTTP 404 — Route Not Found</span>
      <h1 style={{ margin: 0, fontSize: '1.85rem' }}>We couldn&apos;t find that AETHERPad workspace</h1>
      <p style={{ margin: 0, maxWidth: '52ch', color: 'var(--text-muted)' }}>
        The path <code className="mono">{pathname}</code> does not match an active page. Return to Studio Home, jump into
        the flagship workshop room, or explore the embeddable SDK playground.
      </p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('/')}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to Studio Home
        </button>
        <button type="button" className="btn" onClick={() => onNavigate('/room/cohort-lab-01')}>
          <GraduationCap size={15} aria-hidden="true" /> Open Workshop Pad
        </button>
        <button type="button" className="btn" onClick={() => onNavigate('/sdk')}>
          <Compass size={15} aria-hidden="true" /> SDK Playground
        </button>
      </div>
    </main>
  );
}
