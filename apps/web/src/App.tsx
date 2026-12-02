import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { StudioRoomPage } from './pages/StudioRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { getReadableFontEnabled, setColorSchemePreference, setReadableFontEnabled } from './lib/theme';

const SDKPlaygroundPage = lazy(() => import('./features/sdk/SDKPlaygroundPage'));

export function App() {
  const [locationPath, setLocationPath] = useState(() => `${window.location.pathname}${window.location.search}${window.location.hash}`);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  useEffect(() => {
    setReadableFontEnabled(getReadableFontEnabled());

    const onPopState = () => {
      setLocationPath(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const val = e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : 'system';
        setColorSchemePreference(val);
      }
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState(null, '', nextPath);
    setLocationPath(`${window.location.pathname}${window.location.search}${window.location.hash}`);
    window.scrollTo({ top: 0 });
  }, []);

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement('');
    setTimeout(() => setLiveAnnouncement(msg), 30);
  }, []);

  const pathname = window.location.pathname;
  const roomMatch = pathname.match(/^\/room\/([^/]+)$/);

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {pathname === '/' ? (
        <HomePage key={locationPath} onNavigate={navigate} onAnnounce={announce} />
      ) : pathname === '/sdk' ? (
        <Suspense
          fallback={
            <main id="main-content" className="container" style={{ padding: 40, textAlign: 'center' }}>
              <h1>Loading AETHERPad SDK Playground…</h1>
              <progress aria-label="Loading SDK Playground" />
            </main>
          }
        >
          <SDKPlaygroundPage onNavigate={navigate} />
        </Suspense>
      ) : roomMatch ? (
        <StudioRoomPage
          key={decodeURIComponent(roomMatch[1])}
          slug={decodeURIComponent(roomMatch[1])}
          onNavigate={navigate}
          onAnnounce={announce}
        />
      ) : (
        <NotFoundPage pathname={pathname} onNavigate={navigate} />
      )}
    </>
  );
}
