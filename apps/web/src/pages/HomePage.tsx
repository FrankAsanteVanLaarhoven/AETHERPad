import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  AudioLines,
  Code2,
  Download,
  GraduationCap,
  LogOut,
  PenTool,
  PictureInPicture2,
  Plug,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  SunMoon,
  Users,
} from 'lucide-react';
import { ROLE_PERMISSIONS, ROOM_TEMPLATES, type RoomTemplateId } from '@elearningpad/shared';
import { createElearningPadClient } from '@elearningpad/sdk';
import { useAuth } from '../lib/auth';
import { UserAvatar } from '../components/UserAvatar';
import { toggleQuickColorScheme } from '../lib/theme';

interface HomePageProps {
  onNavigate: (path: string) => void;
  onAnnounce: (msg: string) => void;
  onReplaySplash?: () => void;
}

interface RoomListItem {
  slug: string;
  title: string;
  subtitle: string;
  template: RoomTemplateId;
  updatedAt: string;
  participantCount: number;
}

export function HomePage({ onNavigate, onAnnounce, onReplaySplash }: HomePageProps) {
  const { session, user, logout } = useAuth();
  const client = useMemo(
    () => createElearningPadClient({ serverUrl: window.location.origin, token: session?.token }),
    [session?.token]
  );
  const [rooms, setRooms] = useState<RoomListItem[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newTemplate, setNewTemplate] = useState<RoomTemplateId>('workshop-studio');
  const [creating, setCreating] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);

  useEffect(() => {
    document.title = 'AETHERPad — Collaborative Pad, Blackboard, Code Lab & Live Studio';
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    client
      .listRooms()
      .then((list) => setRooms(list))
      .catch(() => {
        setRooms(
          ROOM_TEMPLATES.map((t) => ({
            slug: t.defaultSlug,
            title: t.name,
            subtitle: t.tagline,
            template: t.id,
            updatedAt: new Date().toISOString(),
            participantCount: 4,
          }))
        );
      });

    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, [client]);

  const handleJoinCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim();
    if (!cleaned) return;
    setJoinError('');
    try {
      const invite = await client.resolveJoinCode(cleaned);
      onNavigate(`/room/${encodeURIComponent(invite.roomSlug)}?role=${invite.role}`);
    } catch {
      if (/^[a-zA-Z0-9_-]{3,}$/.test(cleaned) && !cleaned.includes(' ')) {
        onNavigate(`/room/${encodeURIComponent(cleaned)}`);
      } else {
        setJoinError('Join code not found. Try COHORT-01, REVIEW-01, or enter a workspace slug.');
      }
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    const slugBase = (newTitle.trim() || newTemplate)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    const slug = `${slugBase}-${Math.random().toString(36).slice(2, 5)}`;
    try {
      const room = await client.createRoom({ slug, title: newTitle.trim() || undefined, template: newTemplate });
      onAnnounce(`Created workspace "${room.title}".`);
      onNavigate(`/room/${encodeURIComponent(room.slug)}`);
    } catch {
      onNavigate(`/room/${encodeURIComponent(slug)}`);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header className="topbar">
        <div className="topbar-inner container">
          <a href="/" className="brand" onClick={(e) => { e.preventDefault(); onNavigate('/'); }}>
            <img src="/favicon.svg" alt="" width={28} height={28} />
            <span>AETHERPad</span>
            <span className="badge badge-accent">PWA • WebRTC • SDK</span>
          </a>

          <nav aria-label="Primary" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('/room/cohort-lab-01#L6')}>
              <GraduationCap size={14} aria-hidden="true" /> Live Workshop Demo
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('/sdk')}>
              <Plug size={14} aria-hidden="true" /> SDK Playground
            </button>
            {installPrompt && (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => void installPrompt.prompt()}>
                <Download size={14} aria-hidden="true" /> Install App
              </button>
            )}
            {onReplaySplash && (
              <button type="button" className="btn btn-icon btn-sm btn-ghost" onClick={onReplaySplash} aria-label="Replay AETHERPad splash screen" title="Replay splash screen">
                <RotateCcw size={15} aria-hidden="true" />
              </button>
            )}
            <button type="button" className="btn btn-icon btn-sm" onClick={() => toggleQuickColorScheme()} aria-label="Toggle light and dark theme">
              <SunMoon size={16} aria-hidden="true" />
            </button>
            {user && (
              <>
                <div className="user-session-chip" title={`${user.name} (${ROLE_PERMISSIONS[user.role].label})`}>
                  <UserAvatar name={user.name} color={user.color} avatarUrl={user.avatarUrl} size={24} online />
                  <span>{user.name}</span>
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={async () => {
                    await logout();
                    onAnnounce('Signed out of AETHERPad.');
                    onNavigate('/login');
                  }}
                >
                  <LogOut size={14} aria-hidden="true" /> Sign out
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      <main id="main-content" className="container" style={{ flex: 1, paddingBottom: 56 }}>
        <section className="hero">
          <div className="hero-grid">
            <div>
              <span className="badge badge-accent">
                <Sparkles size={13} aria-hidden="true" />{' '}
                {user
                  ? `Welcome, ${user.name} • ${ROLE_PERMISSIONS[user.role].label}${user.isGuest ? ' (Guest)' : ''}`
                  : 'Interactive Learning, Research & Engineering Platform'}
              </span>
              <h1>Collaborative Pad, Freehand Blackboard, Code Lab &amp; Live PiP Studio.</h1>
              <p className="hero-lead">
                Built for educators, Tutor Reviewers, R&amp;D labs, Product teams, and DevOps/CloudOps squads — with
                drag-and-drop note &amp; group organization, hands-free Voice Activation (STT/TTS/STS), movable PiP
                camera &amp; screen recording, in-browser Python/SQL/DevOps sandboxes, WebRTC, PWA, and SDK.
              </p>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primary" onClick={() => onNavigate('/room/cohort-lab-01#L6')}>
                  Open Flagship Workshop (`cohort-lab-01`) <ArrowRight size={16} aria-hidden="true" />
                </button>
                <button type="button" className="btn" onClick={() => onNavigate('/room/cloudops-drill-01?mode=ide')}>
                  <Code2 size={16} aria-hidden="true" /> Launch Code &amp; CloudOps Lab
                </button>
              </div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                <span className="badge"><AudioLines size={12} aria-hidden="true" /> Voice STT / TTS / STS</span>
                <span className="badge"><PenTool size={12} aria-hidden="true" /> Freehand Blackboard</span>
                <span className="badge"><PictureInPicture2 size={12} aria-hidden="true" /> Movable PiP &amp; Recording</span>
                <span className="badge"><Radio size={12} aria-hidden="true" /> WebRTC Live Broadcast</span>
              </div>
            </div>

            <div className="card" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
              <form onSubmit={handleJoinCode} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1rem' }}>Join a Live Session or Review Queue</h2>
                <label htmlFor="join-code-input" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Enter a join code (try <code className="mono">COHORT-01</code> or <code className="mono">REVIEW-01</code>) or room slug:
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input id="join-code-input" className="input mono" value={joinCode} onChange={(e) => setJoinCode(e.target.value)} placeholder="COHORT-01" />
                  <button type="submit" className="btn btn-primary">Join</button>
                </div>
                {joinError && <p role="alert" style={{ margin: 0, fontSize: '0.8rem', color: 'var(--red)' }}>{joinError}</p>}
              </form>

              <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: 0 }} />

              <form onSubmit={handleCreateRoom} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <h2 style={{ margin: 0, fontSize: '1rem' }}>Create a New Studio Workspace</h2>
                <div>
                  <label htmlFor="create-title" style={{ fontSize: '0.78rem', fontWeight: 600 }}>Workspace Title</label>
                  <input id="create-title" className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g., Applied Systems Lab or Python Cohort" />
                </div>
                <div>
                  <label htmlFor="create-template" style={{ fontSize: '0.78rem', fontWeight: 600 }}>Team / Learning Template</label>
                  <select id="create-template" className="select" value={newTemplate} onChange={(e) => setNewTemplate(e.target.value as RoomTemplateId)}>
                    {ROOM_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  <Plus size={15} aria-hidden="true" /> {creating ? 'Creating Workspace…' : 'Launch Collaborative Room'}
                </button>
              </form>
            </div>
          </div>
        </section>

        <section style={{ marginTop: 12 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.25rem' }}>Active Studio Rooms</h2>
          <div className="room-grid">
            {rooms.map((r) => (
              <article key={r.slug} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                    <span className="badge mono">/{r.slug}</span>
                    <span className="badge"><Users size={11} aria-hidden="true" /> {r.participantCount}</span>
                  </div>
                  <h3 style={{ margin: '0 0 6px', fontSize: '1rem' }}>{r.title}</h3>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>{r.subtitle}</p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => onNavigate(`/room/${r.slug}`)}>Open Pad</button>
                  <button type="button" className="btn btn-sm" onClick={() => onNavigate(`/room/${r.slug}?mode=canvas`)}>Blackboard</button>
                  <button type="button" className="btn btn-sm" onClick={() => onNavigate(`/room/${r.slug}?mode=ide`)}>Code Lab</button>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section style={{ marginTop: 32 }}>
          <h2 style={{ margin: '0 0 12px', fontSize: '1.25rem' }}>Built for Every Learning, Research &amp; Engineering Team</h2>
          <div className="template-grid">
            {ROOM_TEMPLATES.map((tpl) => (
              <article key={tpl.id} className="card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span className="badge badge-accent" style={{ alignSelf: 'flex-start' }}>{tpl.audience}</span>
                <h3 style={{ margin: 0, fontSize: '1rem' }}>{tpl.name}</h3>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-muted)' }}>{tpl.tagline}</p>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                  {tpl.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </main>

      <footer style={{ borderTop: '1px solid var(--border)', padding: '16px 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
        <div className="container" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span>AETHERPad — Open Collaborative Learning, Blackboard, Code Lab &amp; CloudOps Studio</span>
          <span>Offline-First PWA • WebRTC • Movable PiP • Voice STT/TTS • SDK • Mobile Companion</span>
        </div>
      </footer>
    </div>
  );
}
