import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  AUTHOR_PALETTE,
  generateAvatarDataUri,
  type AuthSession,
  type AuthUser,
  type GuestLoginRequest,
  type LoginRequest,
  type PasswordResetConfirmRequest,
  type RegisterRequest,
} from '@elearningpad/shared';
import { createElearningPadClient } from '@elearningpad/sdk';

const SESSION_STORAGE_KEY = 'aetherpad-auth-session';

interface AuthContextValue {
  session: AuthSession | null;
  user: AuthUser | null;
  checkingSession: boolean;
  sessionNotice: string;
  clearSessionNotice: () => void;
  login: (input: LoginRequest) => Promise<AuthSession>;
  register: (input: RegisterRequest) => Promise<AuthSession>;
  guestLogin: (input: GuestLoginRequest) => Promise<{ session: AuthSession; roomSlug?: string }>;
  logout: () => Promise<void>;
  updateUserProfile: (patch: Partial<Pick<AuthUser, 'name' | 'pronouns' | 'institution' | 'role' | 'color' | 'avatarUrl'>>) => void;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; message: string; devResetCode?: string }>;
  confirmPasswordReset: (input: PasswordResetConfirmRequest) => Promise<AuthSession>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredSession(): { session: AuthSession; persistent: boolean } | null {
  try {
    const persistentRaw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (persistentRaw) {
      const parsed = JSON.parse(persistentRaw) as AuthSession;
      if (parsed?.token && parsed?.user?.id) {
        return { session: parsed, persistent: true };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  try {
    const tempRaw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (tempRaw) {
      const parsed = JSON.parse(tempRaw) as AuthSession;
      if (parsed?.token && parsed?.user?.id) {
        return { session: parsed, persistent: false };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeStoredSession(session: AuthSession | null, persistent: boolean): void {
  try {
    localStorage.removeItem(SESSION_STORAGE_KEY);
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (session) {
      const raw = JSON.stringify(session);
      if (persistent) {
        localStorage.setItem(SESSION_STORAGE_KEY, raw);
      } else {
        sessionStorage.setItem(SESSION_STORAGE_KEY, raw);
      }
    }
  } catch {
    // Ignore storage write errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const initial = useMemo(() => readStoredSession(), []);
  const [session, setSession] = useState<AuthSession | null>(initial?.session ?? null);
  const [persistent, setPersistent] = useState<boolean>(initial?.persistent ?? true);
  const [checkingSession, setCheckingSession] = useState<boolean>(Boolean(initial?.session));
  const [sessionNotice, setSessionNotice] = useState<string>('');

  const client = useMemo(
    () =>
      createElearningPadClient({
        serverUrl: window.location.origin,
        token: session?.token,
      }),
    [session?.token]
  );

  // Verify stored session against backend on startup (supports offline PWA gracefully)
  useEffect(() => {
    const stored = readStoredSession();
    if (!stored) {
      setCheckingSession(false);
      return;
    }

    let cancelled = false;
    const verifyClient = createElearningPadClient({
      serverUrl: window.location.origin,
      token: stored.session.token,
    });

    verifyClient
      .getSession()
      .then((verified) => {
        if (cancelled) return;
        const refreshed: AuthSession = {
          token: stored.session.token,
          user: verified.user,
          issuedAt: verified.issuedAt,
          expiresAt: verified.expiresAt,
          offline: false,
        };
        setSession(refreshed);
        setPersistent(stored.persistent);
        writeStoredSession(refreshed, stored.persistent);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        const isExpiredOrRevoked =
          msg.includes('expired') ||
          msg.includes('signed out') ||
          msg.includes('(401)');

        if (isExpiredOrRevoked && !stored.session.offline) {
          setSession(null);
          writeStoredSession(null, true);
          setSessionNotice('Your previous session expired or was signed out. Sign in again to continue.');
        } else {
          // Network unreachable: retain offline-first session cleanly
          setSession({ ...stored.session, offline: true });
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Keep sign-out / account switches synchronized across tabs
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_STORAGE_KEY) return;
      if (!e.newValue) {
        setSession(null);
        return;
      }
      try {
        const next = JSON.parse(e.newValue) as AuthSession;
        if (next?.token && next?.user?.id) {
          setSession(next);
          setPersistent(true);
        }
      } catch {
        // Ignore invalid storage payload
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const persistSession = useCallback((next: AuthSession, remember: boolean) => {
    setSession(next);
    setPersistent(remember);
    setSessionNotice('');
    writeStoredSession(next, remember);
  }, []);

  const login = useCallback(
    async (input: LoginRequest): Promise<AuthSession> => {
      const authClient = createElearningPadClient({ serverUrl: window.location.origin });
      const res = await authClient.login(input);
      const next: AuthSession = { ...res, offline: false };
      persistSession(next, Boolean(input.rememberMe));
      return next;
    },
    [persistSession]
  );

  const register = useCallback(
    async (input: RegisterRequest): Promise<AuthSession> => {
      const authClient = createElearningPadClient({ serverUrl: window.location.origin });
      const res = await authClient.register(input);
      const next: AuthSession = { ...res, offline: false };
      persistSession(next, true);
      return next;
    },
    [persistSession]
  );

  const guestLogin = useCallback(
    async (input: GuestLoginRequest): Promise<{ session: AuthSession; roomSlug?: string }> => {
      const authClient = createElearningPadClient({ serverUrl: window.location.origin });
      try {
        const res = await authClient.guestLogin(input);
        const next: AuthSession = {
          token: res.token,
          user: res.user,
          issuedAt: res.issuedAt,
          expiresAt: res.expiresAt,
          offline: false,
        };
        persistSession(next, false);
        return { session: next, roomSlug: res.roomSlug };
      } catch (err) {
        // If server is completely unreachable (offline PWA), allow explicit offline guest pass
        if (err instanceof TypeError) {
          const name = input.name.trim();
          const color = AUTHOR_PALETTE[Math.floor(Math.random() * AUTHOR_PALETTE.length)];
          const guestId = `guest-offline-${Math.random().toString(36).slice(2, 8)}`;
          const now = new Date();
          const next: AuthSession = {
            token: `offline_${guestId}`,
            user: {
              id: guestId,
              name,
              email: `${guestId}@offline.aetherpad.local`,
              role: input.role && input.role !== 'host' ? input.role : 'collaborator',
              institution: 'Offline Guest Session',
              color,
              avatarUrl: generateAvatarDataUri(name, color, 2),
              isGuest: true,
              createdAt: now.toISOString(),
            },
            issuedAt: now.toISOString(),
            expiresAt: new Date(now.getTime() + 1000 * 60 * 60 * 12).toISOString(),
            offline: true,
          };
          persistSession(next, false);
          return { session: next };
        }
        throw err;
      }
    },
    [persistSession]
  );

  const logout = useCallback(async () => {
    try {
      await client.logout();
    } catch {
      // Clear local session even if server is offline
    }
    setSession(null);
    writeStoredSession(null, true);
  }, [client]);

  const updateUserProfile = useCallback(
    (patch: Partial<Pick<AuthUser, 'name' | 'pronouns' | 'institution' | 'role' | 'color' | 'avatarUrl'>>) => {
      setSession((prev) => {
        if (!prev) return prev;
        const next: AuthSession = {
          ...prev,
          user: { ...prev.user, ...patch },
        };
        writeStoredSession(next, persistent);
        return next;
      });
    },
    [persistent]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const authClient = createElearningPadClient({ serverUrl: window.location.origin });
    return authClient.requestPasswordReset(email);
  }, []);

  const confirmPasswordReset = useCallback(
    async (input: PasswordResetConfirmRequest): Promise<AuthSession> => {
      const authClient = createElearningPadClient({ serverUrl: window.location.origin });
      const res = await authClient.confirmPasswordReset(input);
      const next: AuthSession = { ...res, offline: false };
      persistSession(next, true);
      return next;
    },
    [persistSession]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      checkingSession,
      sessionNotice,
      clearSessionNotice: () => setSessionNotice(''),
      login,
      register,
      guestLogin,
      logout,
      updateUserProfile,
      requestPasswordReset,
      confirmPasswordReset,
    }),
    [
      session,
      checkingSession,
      sessionNotice,
      login,
      register,
      guestLogin,
      logout,
      updateUserProfile,
      requestPasswordReset,
      confirmPasswordReset,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
