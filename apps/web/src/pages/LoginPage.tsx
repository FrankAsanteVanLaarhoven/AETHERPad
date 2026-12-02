import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  AudioLines,
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LogOut,
  PenTool,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  SunMoon,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { ROLE_PERMISSIONS, type UserRole } from '@elearningpad/shared';
import { useAuth } from '../lib/auth';
import { toggleQuickColorScheme } from '../lib/theme';
import { UserAvatar } from '../components/UserAvatar';

type AuthTab = 'signin' | 'signup' | 'guest' | 'recover';

interface LoginPageProps {
  onNavigate: (path: string) => void;
  onAnnounce: (msg: string) => void;
  onReplaySplash: () => void;
  nextPath?: string;
}

const DEMO_PERSONAS: Array<{
  label: string;
  roleLabel: string;
  email: string;
  password: string;
  color: string;
}> = [
  {
    label: 'Dr. Elena Vance',
    roleLabel: 'Host / Instructor',
    email: 'elena.vance@aetherpad.org',
    password: 'AetherHost!2026',
    color: '#7c3aed',
  },
  {
    label: 'Marcus Chen',
    roleLabel: 'Tutor Reviewer',
    email: 'marcus.chen@aetherpad.org',
    password: 'AetherTutor!2026',
    color: '#0d9488',
  },
  {
    label: 'Alex Rivera',
    roleLabel: 'Learner / Collaborator',
    email: 'alex.rivera@aetherpad.org',
    password: 'AetherLearn!2026',
    color: '#0284c7',
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,128}$/;

export function LoginPage({ onNavigate, onAnnounce, onReplaySplash, nextPath }: LoginPageProps) {
  const {
    user,
    sessionNotice,
    clearSessionNotice,
    login,
    register,
    guestLogin,
    logout,
    requestPasswordReset,
    confirmPasswordReset,
  } = useAuth();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  // Sign-in state
  const [signInEmail, setSignInEmail] = useState('');
  const [signInPassword, setSignInPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showSignInPw, setShowSignInPw] = useState(false);

  // Sign-up state
  const [signUpName, setSignUpName] = useState('');
  const [signUpEmail, setSignUpEmail] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [signUpRole, setSignUpRole] = useState<UserRole>('collaborator');
  const [signUpInstitution, setSignUpInstitution] = useState('');
  const [showSignUpPw, setShowSignUpPw] = useState(false);

  // Guest state
  const [guestName, setGuestName] = useState('');
  const [guestJoinCode, setGuestJoinCode] = useState('');
  const [guestRole, setGuestRole] = useState<UserRole>('collaborator');

  // Recovery state
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverCode, setRecoverCode] = useState('');
  const [recoverNewPassword, setRecoverNewPassword] = useState('');
  const [showRecoverPw, setShowRecoverPw] = useState(false);
  const [recoverStep, setRecoverStep] = useState<'request' | 'confirm'>('request');
  const [devResetCode, setDevResetCode] = useState('');

  // Track which fields have been blurred or submitted for accessible validation timing
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const formRef = useRef<HTMLFormElement | null>(null);

  const destination = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') && nextPath !== '/login'
    ? nextPath
    : '/';

  useEffect(() => {
    const titles: Record<AuthTab, string> = {
      signin: 'Sign In — AETHERPad',
      signup: 'Create Account — AETHERPad',
      guest: 'Guest Access — AETHERPad',
      recover: 'Reset Password — AETHERPad',
    };
    document.title = user ? 'Account Session — AETHERPad' : titles[tab];
  }, [tab, user]);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setFormError('');
    setFormSuccess('');
    setTouched({});
    clearSessionNotice();
  };

  const markTouched = (field: string) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const fieldErrors = {
    signInEmail:
      touched.signInEmail && !EMAIL_RE.test(signInEmail.trim())
        ? 'Enter an email address in the format you@example.com.'
        : '',
    signInPassword:
      touched.signInPassword && signInPassword.length === 0
        ? 'Enter your account password.'
        : '',
    signUpName:
      touched.signUpName && signUpName.trim().length < 2
        ? 'Enter your full name (at least 2 characters).'
        : '',
    signUpEmail:
      touched.signUpEmail && !EMAIL_RE.test(signUpEmail.trim())
        ? 'Enter an email address in the format you@example.com.'
        : '',
    signUpPassword:
      touched.signUpPassword && !PASSWORD_RE.test(signUpPassword)
        ? 'Password does not meet all the requirements listed above.'
        : '',
    guestName:
      touched.guestName && guestName.trim().length < 2
        ? 'Enter a display name (at least 2 characters).'
        : '',
    recoverEmail:
      touched.recoverEmail && !EMAIL_RE.test(recoverEmail.trim())
        ? 'Enter an email address in the format you@example.com.'
        : '',
    recoverCode:
      touched.recoverCode && !/^\d{6}$/.test(recoverCode.trim())
        ? 'Enter the 6-digit recovery code.'
        : '',
    recoverNewPassword:
      touched.recoverNewPassword && !PASSWORD_RE.test(recoverNewPassword)
        ? 'Password does not meet all the requirements listed above.'
        : '',
  };

  const focusFirstInvalid = (ids: string[]) => {
    for (const id of ids) {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (el) {
        el.focus();
        return;
      }
    }
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    clearSessionNotice();

    const emailValid = EMAIL_RE.test(signInEmail.trim());
    const pwValid = signInPassword.length > 0;
    if (!emailValid || !pwValid) {
      setTouched({ signInEmail: true, signInPassword: true });
      const invalidIds: string[] = [];
      if (!emailValid) invalidIds.push('login-email');
      if (!pwValid) invalidIds.push('login-password');
      focusFirstInvalid(invalidIds);
      return;
    }

    setBusy(true);
    try {
      const session = await login({
        email: signInEmail.trim(),
        password: signInPassword,
        rememberMe,
      });
      onAnnounce(`Signed in as ${session.user.name}.`);
      onNavigate(destination);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not reach the AETHERPad server. Check your connection or continue as an offline guest.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDemoPersona = async (persona: (typeof DEMO_PERSONAS)[number]) => {
    setFormError('');
    setFormSuccess('');
    clearSessionNotice();
    setSignInEmail(persona.email);
    setSignInPassword(persona.password);
    setBusy(true);
    try {
      const session = await login({
        email: persona.email,
        password: persona.password,
        rememberMe: true,
      });
      onAnnounce(`Signed in as ${session.user.name} (${ROLE_PERMISSIONS[session.user.role].label}).`);
      onNavigate(destination);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Demo sign-in failed because the sync server is unreachable.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    clearSessionNotice();

    const nameValid = signUpName.trim().length >= 2;
    const emailValid = EMAIL_RE.test(signUpEmail.trim());
    const pwValid = PASSWORD_RE.test(signUpPassword);
    if (!nameValid || !emailValid || !pwValid) {
      setTouched({ signUpName: true, signUpEmail: true, signUpPassword: true });
      const invalidIds: string[] = [];
      if (!nameValid) invalidIds.push('signup-name');
      if (!emailValid) invalidIds.push('signup-email');
      if (!pwValid) invalidIds.push('signup-password');
      focusFirstInvalid(invalidIds);
      return;
    }

    setBusy(true);
    try {
      const session = await register({
        name: signUpName.trim(),
        email: signUpEmail.trim(),
        password: signUpPassword,
        role: signUpRole,
        institution: signUpInstitution.trim() || undefined,
      });
      onAnnounce(`Created account and signed in as ${session.user.name}.`);
      onNavigate(destination);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not create your account. Check your connection and try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    clearSessionNotice();

    if (guestName.trim().length < 2) {
      setTouched({ guestName: true });
      focusFirstInvalid(['guest-name']);
      return;
    }

    setBusy(true);
    try {
      const result = await guestLogin({
        name: guestName.trim(),
        role: guestRole,
        joinCode: guestJoinCode.trim() || undefined,
      });
      onAnnounce(`Joined as guest ${result.session.user.name}.`);
      if (result.roomSlug) {
        onNavigate(`/room/${encodeURIComponent(result.roomSlug)}?role=${result.session.user.role}`);
      } else {
        onNavigate(destination);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Guest sign-in failed. Please try again.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    if (!EMAIL_RE.test(recoverEmail.trim())) {
      setTouched({ recoverEmail: true });
      focusFirstInvalid(['recover-email']);
      return;
    }
    setBusy(true);
    try {
      const res = await requestPasswordReset(recoverEmail.trim());
      setFormSuccess(res.message);
      setDevResetCode(res.devResetCode ?? '');
      setRecoverStep('confirm');
      onAnnounce('Recovery code generated.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not start password recovery.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    const codeValid = /^\d{6}$/.test(recoverCode.trim());
    const pwValid = PASSWORD_RE.test(recoverNewPassword);
    if (!codeValid || !pwValid) {
      setTouched({ recoverCode: true, recoverNewPassword: true });
      const invalidIds: string[] = [];
      if (!codeValid) invalidIds.push('recover-code');
      if (!pwValid) invalidIds.push('recover-password');
      focusFirstInvalid(invalidIds);
      return;
    }
    setBusy(true);
    try {
      const session = await confirmPasswordReset({
        email: recoverEmail.trim(),
        resetCode: recoverCode.trim(),
        newPassword: recoverNewPassword,
      });
      onAnnounce(`Password updated. Signed in as ${session.user.name}.`);
      onNavigate(destination);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not reset password.');
    } finally {
      setBusy(false);
    }
  };

  const headingByTab: Record<AuthTab, string> = {
    signin: 'Sign in to AETHERPad',
    signup: 'Create your AETHERPad account',
    guest: 'Continue with a Guest Pass',
    recover: 'Reset your password',
  };

  const subtitleByTab: Record<AuthTab, string> = {
    signin: 'Access your collaborative pads, blackboards, code labs, and review queues.',
    signup: 'Set up your studio profile with role-based permissions and offline sync.',
    guest: 'Jump directly into a live cohort or review room with a display name or join code.',
    recover: 'Request a 6-digit recovery code to set a fresh password for your account.',
  };

  return (
    <div className="auth-shell">
      <header className="topbar">
        <div className="topbar-inner container">
          <a
            href={user ? '/' : '/login'}
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              onNavigate(user ? '/' : '/login');
            }}
          >
            <img src="/favicon.svg" alt="" width={28} height={28} />
            <span>AETHERPad</span>
            <span className="badge badge-accent">Studio Auth</span>
          </a>

          <nav aria-label="Authentication utilities" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={onReplaySplash}
            >
              <RotateCcw size={14} aria-hidden="true" /> Replay Splash
            </button>
            <button
              type="button"
              className="btn btn-icon btn-sm"
              onClick={() => toggleQuickColorScheme()}
              aria-label="Toggle light and dark theme"
            >
              <SunMoon size={16} aria-hidden="true" />
            </button>
          </nav>
        </div>
      </header>

      <main id="main-content" className="container auth-main">
        <div className="auth-layout">
          {/* Brand showcase column (appears second on mobile so keyboard never obscures Sign in button) */}
          <aside className="auth-showcase" aria-label="AETHERPad capabilities">
            <span className="badge badge-accent" style={{ alignSelf: 'flex-start' }}>
              <Sparkles size={13} aria-hidden="true" /> Unified Learning, Research &amp; Engineering Studio
            </span>
            <h2 className="auth-showcase-title">
              One studio for live teaching, collaborative coding, and global teams.
            </h2>
            <p className="auth-showcase-lead">
              Sign in to carry your profile avatar, role permissions, localization preferences, and
              offline workspace snapshots seamlessly across every room.
            </p>

            <ul className="auth-feature-list">
              <li>
                <span className="auth-feature-icon" aria-hidden="true"><PenTool size={16} /></span>
                <div>
                  <strong>Collaborative Pad &amp; Freehand Blackboard</strong>
                  <span>Drag-and-drop note groups, line anchors, chalk/pen canvas, and presenter focus.</span>
                </div>
              </li>
              <li>
                <span className="auth-feature-icon" aria-hidden="true"><Code2 size={16} /></span>
                <div>
                  <strong>Python, SQL, JS &amp; CloudOps Sandbox</strong>
                  <span>Run code notebooks and DevOps manifests directly in the browser with Tutor Reviews.</span>
                </div>
              </li>
              <li>
                <span className="auth-feature-icon" aria-hidden="true"><AudioLines size={16} /></span>
                <div>
                  <strong>Voice STT/TTS, Movable PiP &amp; WebRTC</strong>
                  <span>Hands-free voice commands, camera/screen recording, and low-latency live huddles.</span>
                </div>
              </li>
              <li>
                <span className="auth-feature-icon" aria-hidden="true"><Globe size={16} /></span>
                <div>
                  <strong>30 Languages, RTL &amp; Live World Clock</strong>
                  <span>Built-in translation, Arabic/Hebrew/Urdu RTL layouts, and global cohort scheduling.</span>
                </div>
              </li>
            </ul>

            <div className="auth-trust-strip">
              <span className="badge"><ShieldCheck size={12} aria-hidden="true" /> Scrypt Hashed Credentials</span>
              <span className="badge"><Radio size={12} aria-hidden="true" /> Offline-First PWA</span>
              <span className="badge"><UserCheck size={12} aria-hidden="true" /> 6 RBAC Studio Roles</span>
            </div>
          </aside>

          {/* Primary Auth Card (appears first on mobile viewports) */}
          <section className="card auth-card" aria-labelledby="auth-heading">
            {user ? (
              <div className="auth-signed-in-panel">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <UserAvatar name={user.name} color={user.color} avatarUrl={user.avatarUrl} size={52} online />
                  <div>
                    <h1 id="auth-heading" className="auth-title" style={{ marginBottom: 4 }}>
                      Signed in as {user.name}
                    </h1>
                    <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                      {user.email} • <span className="badge badge-accent">{ROLE_PERMISSIONS[user.role].label}</span>
                    </p>
                  </div>
                </div>
                <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                  Your active session is ready. Continue into AETHERPad Studio or sign out to switch accounts.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onNavigate(destination)}
                  >
                    Continue to Studio <ArrowRight size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={async () => {
                      await logout();
                      onAnnounce('Signed out of AETHERPad.');
                    }}
                  >
                    <LogOut size={15} aria-hidden="true" /> Sign out &amp; switch account
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signin' || tab === 'recover'}
                    className="tab-btn"
                    onClick={() => switchTab('signin')}
                  >
                    <KeyRound size={14} aria-hidden="true" /> Sign in
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'signup'}
                    className="tab-btn"
                    onClick={() => switchTab('signup')}
                  >
                    <UserPlus size={14} aria-hidden="true" /> Create account
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={tab === 'guest'}
                    className="tab-btn"
                    onClick={() => switchTab('guest')}
                  >
                    <UserCheck size={14} aria-hidden="true" /> Guest pass
                  </button>
                </div>

                <div className="auth-card-head">
                  <h1 id="auth-heading" className="auth-title">{headingByTab[tab]}</h1>
                  <p className="auth-subtitle">{subtitleByTab[tab]}</p>
                </div>

                {sessionNotice && (
                  <div role="status" className="auth-alert auth-alert-warn">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{sessionNotice}</span>
                  </div>
                )}

                {formError && (
                  <div role="alert" className="auth-alert auth-alert-error">
                    <AlertCircle size={16} aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                {formSuccess && (
                  <div role="status" className="auth-alert auth-alert-success">
                    <CheckCircle2 size={16} aria-hidden="true" />
                    <span>{formSuccess}</span>
                  </div>
                )}

                {tab === 'signin' && (
                  <>
                    <form ref={formRef} onSubmit={handleSignIn} className="auth-form" noValidate>
                      <div className="auth-field">
                        <label htmlFor="login-email" className="auth-label">Email address</label>
                        <span id="login-email-hint" className="field-hint">Format: you@example.com</span>
                        <input
                          id="login-email"
                          name="email"
                          type="email"
                          className={`input${fieldErrors.signInEmail ? ' is-invalid' : ''}`}
                          autoComplete="username"
                          spellCheck={false}
                          enterKeyHint="next"
                          required
                          value={signInEmail}
                          onChange={(e) => setSignInEmail(e.target.value)}
                          onBlur={() => markTouched('signInEmail')}
                          aria-invalid={fieldErrors.signInEmail ? 'true' : 'false'}
                          aria-describedby={
                            fieldErrors.signInEmail ? 'login-email-hint login-email-error' : 'login-email-hint'
                          }
                          placeholder="elena.vance@aetherpad.org"
                        />
                        {fieldErrors.signInEmail && (
                          <p id="login-email-error" className="field-error">
                            <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.signInEmail}
                          </p>
                        )}
                      </div>

                      <div className="auth-field">
                        <label htmlFor="login-password" className="auth-label">Password</label>
                        <div className="password-wrap">
                          <input
                            id="login-password"
                            name="password"
                            type={showSignInPw ? 'text' : 'password'}
                            className={`input password-input${fieldErrors.signInPassword ? ' is-invalid' : ''}`}
                            autoComplete="current-password"
                            enterKeyHint="done"
                            required
                            value={signInPassword}
                            onChange={(e) => setSignInPassword(e.target.value)}
                            onBlur={() => markTouched('signInPassword')}
                            aria-invalid={fieldErrors.signInPassword ? 'true' : 'false'}
                            aria-describedby={fieldErrors.signInPassword ? 'login-password-error' : undefined}
                            placeholder="Enter your password"
                          />
                          <button
                            type="button"
                            className="password-toggle"
                            onClick={() => setShowSignInPw((v) => !v)}
                            aria-label={showSignInPw ? 'Hide password' : 'Show password'}
                            aria-pressed={showSignInPw}
                          >
                            {showSignInPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                          </button>
                        </div>
                        {fieldErrors.signInPassword && (
                          <p id="login-password-error" className="field-error">
                            <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.signInPassword}
                          </p>
                        )}
                      </div>

                      <div className="auth-row-between">
                        <label className="auth-checkbox-label">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                          />
                          <span>Keep me signed in</span>
                        </label>
                        <button
                          type="button"
                          className="auth-link-btn"
                          onClick={() => {
                            setRecoverEmail(signInEmail);
                            setRecoverStep('request');
                            setDevResetCode('');
                            switchTab('recover');
                          }}
                        >
                          Forgot password?
                        </button>
                      </div>

                      <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                        {busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={15} aria-hidden="true" />
                      </button>

                      {busy && <progress className="auth-busy-bar" aria-label="Signing in" />}
                    </form>

                    <div className="auth-divider">
                      <span>Quick Studio Demo Accounts</span>
                    </div>

                    <div className="demo-persona-grid">
                      {DEMO_PERSONAS.map((persona) => (
                        <button
                          key={persona.email}
                          type="button"
                          className="demo-persona-btn"
                          disabled={busy}
                          onClick={() => void handleDemoPersona(persona)}
                        >
                          <UserAvatar name={persona.label} color={persona.color} size={30} />
                          <span className="demo-persona-meta">
                            <strong>{persona.label}</strong>
                            <span>{persona.roleLabel}</span>
                          </span>
                          <ArrowRight size={14} aria-hidden="true" style={{ color: 'var(--text-subtle)' }} />
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {tab === 'signup' && (
                  <form ref={formRef} onSubmit={handleSignUp} className="auth-form" noValidate>
                    <div className="auth-field">
                      <label htmlFor="signup-name" className="auth-label">Full name</label>
                      <input
                        id="signup-name"
                        name="fullname"
                        type="text"
                        className={`input${fieldErrors.signUpName ? ' is-invalid' : ''}`}
                        autoComplete="name"
                        enterKeyHint="next"
                        required
                        value={signUpName}
                        onChange={(e) => setSignUpName(e.target.value)}
                        onBlur={() => markTouched('signUpName')}
                        aria-invalid={fieldErrors.signUpName ? 'true' : 'false'}
                        aria-describedby={fieldErrors.signUpName ? 'signup-name-error' : undefined}
                        placeholder="e.g., Sora Takahashi"
                      />
                      {fieldErrors.signUpName && (
                        <p id="signup-name-error" className="field-error">
                          <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.signUpName}
                        </p>
                      )}
                    </div>

                    <div className="auth-field">
                      <label htmlFor="signup-email" className="auth-label">Email address</label>
                      <span id="signup-email-hint" className="field-hint">Format: you@example.com</span>
                      <input
                        id="signup-email"
                        name="email"
                        type="email"
                        className={`input${fieldErrors.signUpEmail ? ' is-invalid' : ''}`}
                        autoComplete="username"
                        spellCheck={false}
                        enterKeyHint="next"
                        required
                        value={signUpEmail}
                        onChange={(e) => setSignUpEmail(e.target.value)}
                        onBlur={() => markTouched('signUpEmail')}
                        aria-invalid={fieldErrors.signUpEmail ? 'true' : 'false'}
                        aria-describedby={
                          fieldErrors.signUpEmail ? 'signup-email-hint signup-email-error' : 'signup-email-hint'
                        }
                        placeholder="sora@university.edu"
                      />
                      {fieldErrors.signUpEmail && (
                        <p id="signup-email-error" className="field-error">
                          <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.signUpEmail}
                        </p>
                      )}
                    </div>

                    <div className="auth-field">
                      <label htmlFor="signup-password" className="auth-label">New password</label>
                      <ul
                        id="signup-password-rules"
                        className={`password-rules${fieldErrors.signUpPassword ? ' is-error' : ''}`}
                      >
                        <li>At least 8 characters</li>
                        <li>Uppercase &amp; lowercase letters</li>
                        <li>At least one number and one symbol</li>
                      </ul>
                      <div className="password-wrap">
                        <input
                          id="signup-password"
                          name="new-password"
                          type={showSignUpPw ? 'text' : 'password'}
                          className={`input password-input${fieldErrors.signUpPassword ? ' is-invalid' : ''}`}
                          autoComplete="new-password"
                          enterKeyHint="next"
                          required
                          minLength={8}
                          pattern="(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,}"
                          value={signUpPassword}
                          onChange={(e) => setSignUpPassword(e.target.value)}
                          onBlur={() => markTouched('signUpPassword')}
                          aria-invalid={fieldErrors.signUpPassword ? 'true' : 'false'}
                          aria-describedby={
                            fieldErrors.signUpPassword
                              ? 'signup-password-rules signup-password-error'
                              : 'signup-password-rules'
                          }
                          placeholder="Create a strong password"
                        />
                        <button
                          type="button"
                          className="password-toggle"
                          onClick={() => setShowSignUpPw((v) => !v)}
                          aria-label={showSignUpPw ? 'Hide password' : 'Show password'}
                          aria-pressed={showSignUpPw}
                        >
                          {showSignUpPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                        </button>
                      </div>
                      {fieldErrors.signUpPassword && (
                        <p id="signup-password-error" className="field-error">
                          <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.signUpPassword}
                        </p>
                      )}
                    </div>

                    <div className="auth-two-col">
                      <div className="auth-field">
                        <label htmlFor="signup-role" className="auth-label">Default studio role</label>
                        <select
                          id="signup-role"
                          name="role"
                          className="select"
                          value={signUpRole}
                          onChange={(e) => setSignUpRole(e.target.value as UserRole)}
                        >
                          {(Object.keys(ROLE_PERMISSIONS) as UserRole[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_PERMISSIONS[r].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="auth-field">
                        <label htmlFor="signup-org" className="auth-label">Institution / Team (optional)</label>
                        <input
                          id="signup-org"
                          name="organization"
                          type="text"
                          className="input"
                          autoComplete="organization"
                          enterKeyHint="done"
                          value={signUpInstitution}
                          onChange={(e) => setSignUpInstitution(e.target.value)}
                          placeholder="e.g., Systems Lab"
                        />
                      </div>
                    </div>

                    <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                      {busy ? 'Creating account…' : 'Create account'} <ArrowRight size={15} aria-hidden="true" />
                    </button>

                    {busy && <progress className="auth-busy-bar" aria-label="Creating account" />}
                  </form>
                )}

                {tab === 'guest' && (
                  <form ref={formRef} onSubmit={handleGuest} className="auth-form" noValidate>
                    <div className="auth-field">
                      <label htmlFor="guest-name" className="auth-label">Display name</label>
                      <span id="guest-name-hint" className="field-hint">Shown next to your cursor, pad lines, and chat messages</span>
                      <input
                        id="guest-name"
                        name="fullname"
                        type="text"
                        className={`input${fieldErrors.guestName ? ' is-invalid' : ''}`}
                        autoComplete="name"
                        enterKeyHint="next"
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        onBlur={() => markTouched('guestName')}
                        aria-invalid={fieldErrors.guestName ? 'true' : 'false'}
                        aria-describedby={
                          fieldErrors.guestName ? 'guest-name-hint guest-name-error' : 'guest-name-hint'
                        }
                        placeholder="e.g., Jordan Patel"
                      />
                      {fieldErrors.guestName && (
                        <p id="guest-name-error" className="field-error">
                          <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.guestName}
                        </p>
                      )}
                    </div>

                    <div className="auth-two-col">
                      <div className="auth-field">
                        <label htmlFor="guest-code" className="auth-label">Join code (optional)</label>
                        <span id="guest-code-hint" className="field-hint">Try COHORT-01 or REVIEW-01</span>
                        <input
                          id="guest-code"
                          name="joinCode"
                          type="text"
                          className="input mono"
                          spellCheck={false}
                          autoCapitalize="characters"
                          enterKeyHint="done"
                          aria-describedby="guest-code-hint"
                          value={guestJoinCode}
                          onChange={(e) => setGuestJoinCode(e.target.value)}
                          placeholder="COHORT-01"
                        />
                      </div>

                      <div className="auth-field">
                        <label htmlFor="guest-role" className="auth-label">Guest role</label>
                        <span className="field-hint">Overridden if join code sets a role</span>
                        <select
                          id="guest-role"
                          name="guestRole"
                          className="select"
                          value={guestRole}
                          onChange={(e) => setGuestRole(e.target.value as UserRole)}
                        >
                          <option value="collaborator">Learner / Collaborator</option>
                          <option value="tutor-reviewer">Tutor Reviewer</option>
                          <option value="reviewer">Reviewer (Comment)</option>
                          <option value="observer">Observer (Read-Only)</option>
                        </select>
                      </div>
                    </div>

                    <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                      {busy ? 'Starting guest session…' : 'Continue as guest'} <ArrowRight size={15} aria-hidden="true" />
                    </button>

                    {busy && <progress className="auth-busy-bar" aria-label="Starting guest session" />}
                  </form>
                )}

                {tab === 'recover' && (
                  <div className="auth-form">
                    {recoverStep === 'request' ? (
                      <form onSubmit={handleRecoverRequest} className="auth-form" noValidate>
                        <div className="auth-field">
                          <label htmlFor="recover-email" className="auth-label">Account email address</label>
                          <span id="recover-email-hint" className="field-hint">Format: you@example.com</span>
                          <input
                            id="recover-email"
                            name="email"
                            type="email"
                            className={`input${fieldErrors.recoverEmail ? ' is-invalid' : ''}`}
                            autoComplete="username"
                            spellCheck={false}
                            enterKeyHint="done"
                            required
                            value={recoverEmail}
                            onChange={(e) => setRecoverEmail(e.target.value)}
                            onBlur={() => markTouched('recoverEmail')}
                            aria-invalid={fieldErrors.recoverEmail ? 'true' : 'false'}
                            aria-describedby={
                              fieldErrors.recoverEmail
                                ? 'recover-email-hint recover-email-error'
                                : 'recover-email-hint'
                            }
                            placeholder="elena.vance@aetherpad.org"
                          />
                          {fieldErrors.recoverEmail && (
                            <p id="recover-email-error" className="field-error">
                              <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.recoverEmail}
                            </p>
                          )}
                        </div>

                        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                          {busy ? 'Generating code…' : 'Send recovery code'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleRecoverConfirm} className="auth-form" noValidate>
                        {devResetCode && (
                          <div className="auth-alert auth-alert-info">
                            <KeyRound size={16} aria-hidden="true" />
                            <span>
                              Local workspace recovery code: <strong className="mono">{devResetCode}</strong>
                            </span>
                          </div>
                        )}

                        <div className="auth-field">
                          <label htmlFor="recover-code" className="auth-label">6-digit recovery code</label>
                          <input
                            id="recover-code"
                            name="resetCode"
                            type="text"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            enterKeyHint="next"
                            required
                            className={`input mono${fieldErrors.recoverCode ? ' is-invalid' : ''}`}
                            value={recoverCode}
                            onChange={(e) => setRecoverCode(e.target.value)}
                            onBlur={() => markTouched('recoverCode')}
                            aria-invalid={fieldErrors.recoverCode ? 'true' : 'false'}
                            aria-describedby={fieldErrors.recoverCode ? 'recover-code-error' : undefined}
                            placeholder="123456"
                          />
                          {fieldErrors.recoverCode && (
                            <p id="recover-code-error" className="field-error">
                              <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.recoverCode}
                            </p>
                          )}
                        </div>

                        <div className="auth-field">
                          <label htmlFor="recover-password" className="auth-label">New password</label>
                          <ul
                            id="recover-password-rules"
                            className={`password-rules${fieldErrors.recoverNewPassword ? ' is-error' : ''}`}
                          >
                            <li>At least 8 characters</li>
                            <li>Uppercase &amp; lowercase letters</li>
                            <li>At least one number and one symbol</li>
                          </ul>
                          <div className="password-wrap">
                            <input
                              id="recover-password"
                              name="new-password"
                              type={showRecoverPw ? 'text' : 'password'}
                              className={`input password-input${fieldErrors.recoverNewPassword ? ' is-invalid' : ''}`}
                              autoComplete="new-password"
                              enterKeyHint="done"
                              required
                              minLength={8}
                              value={recoverNewPassword}
                              onChange={(e) => setRecoverNewPassword(e.target.value)}
                              onBlur={() => markTouched('recoverNewPassword')}
                              aria-invalid={fieldErrors.recoverNewPassword ? 'true' : 'false'}
                              aria-describedby={
                                fieldErrors.recoverNewPassword
                                  ? 'recover-password-rules recover-password-error'
                                  : 'recover-password-rules'
                              }
                              placeholder="Choose a new password"
                            />
                            <button
                              type="button"
                              className="password-toggle"
                              onClick={() => setShowRecoverPw((v) => !v)}
                              aria-label={showRecoverPw ? 'Hide password' : 'Show password'}
                              aria-pressed={showRecoverPw}
                            >
                              {showRecoverPw ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                            </button>
                          </div>
                          {fieldErrors.recoverNewPassword && (
                            <p id="recover-password-error" className="field-error">
                              <AlertCircle size={14} aria-hidden="true" /> {fieldErrors.recoverNewPassword}
                            </p>
                          )}
                        </div>

                        <button type="submit" className="btn btn-primary auth-submit" disabled={busy}>
                          {busy ? 'Updating password…' : 'Update password & sign in'}
                        </button>
                      </form>
                    )}

                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => switchTab('signin')}
                    >
                      Back to sign in
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      </main>

      <footer style={{ borderTop: '1px solid var(--border)', padding: '14px 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span>AETHERPad — Collaborative Pad, Blackboard, Code Lab &amp; Live Studio</span>
          <span>Self-Hostable Auth • Offline-First PWA • WebRTC • 30 Languages</span>
        </div>
      </footer>
    </div>
  );
}
