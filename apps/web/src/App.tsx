import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { HomePage } from './pages/HomePage';
import { StudioRoomPage } from './pages/StudioRoomPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LoginPage } from './pages/LoginPage';
import { SplashScreen } from './components/SplashScreen';
import { AuthProvider, useAuth } from './lib/auth';
import { getReadableFontEnabled, setColorSchemePreference, setReadableFontEnabled } from './lib/theme';

const SDKPlaygroundPage = lazy(() => import('./features/sdk/SDKPlaygroundPage'));
const SPLASH_SEEN_KEY = 'aetherpad-splash-seen';

function shouldShowInitialSplash(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('embed') === '1') return false;
    if (params.get('splash') === '1') return true;
    return sessionStorage.getItem(SPLASH_SEEN_KEY) !== '1';
  } catch {
    return true;
  }
}

function AppRouter() {
  const { user, checkingSession } = useAuth();
  const [locationPath, setLocationPath] = useState(
    () => `${window.location.pathname}${window.location.search}${window.location.hash}`
  );
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const [showSplash, setShowSplash] = useState<boolean>(() => shouldShowInitialSplash());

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

  const handleSplashComplete = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SEEN_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setShowSplash(false);
  }, []);

  const handleReplaySplash = useCallback(() => {
    setShowSplash(true);
  }, []);

  const pathname = window.location.pathname;
  const searchParams = new URLSearchParams(window.location.search);
  const isEmbed = searchParams.get('embed') === '1';
  const roomMatch = pathname.match(/^\/room\/([^/]+)$/);
  const isKnownRoute = pathname === '/' || pathname === '/login' || pathname === '/sdk' || Boolean(roomMatch);
  const explicitNext = searchParams.get('next') ?? undefined;

  const requiresAuth = !user && !isEmbed && isKnownRoute && pathname !== '/login';

  return (
    <>
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

      <div aria-live="polite" aria-atomic="true" className="visually-hidden">
        {liveAnnouncement}
      </div>

      {showSplash && (
        <SplashScreen ready={!checkingSession} onComplete={handleSplashComplete} />
      )}

      {!isKnownRoute ? (
        <NotFoundPage pathname={pathname} onNavigate={navigate} />
      ) : pathname === '/login' || requiresAuth ? (
        <LoginPage
          key={pathname === '/login' ? locationPath : `gate-${locationPath}`}
          onNavigate={navigate}
          onAnnounce={announce}
          onReplaySplash={handleReplaySplash}
          nextPath={pathname === '/login' ? explicitNext : locationPath}
        />
      ) : pathname === '/' ? (
        <HomePage
          key={locationPath}
          onNavigate={navigate}
          onAnnounce={announce}
          onReplaySplash={handleReplaySplash}
        />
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

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}
