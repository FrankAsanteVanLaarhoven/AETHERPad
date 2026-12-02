import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  AudioLines,
  Bot,
  Camera,
  Code2,
  Columns2,
  Copy,
  FileText,
  Globe,
  GraduationCap,
  Kanban,
  LogOut,
  MessageSquare,
  Monitor,
  PanelRight,
  PenTool,
  PictureInPicture2,
  Radio,
  Send,
  Settings,
  Share2,
  SunMoon,
  Upload,
  Video,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {
  AUTHOR_PALETTE,
  AVATAR_PRESETS,
  createRoomFromTemplate,
  generateAvatarDataUri,
  getLanguageMeta,
  ROLE_PERMISSIONS,
  runLocalAssistant,
  SUPPORTED_LANGUAGES,
  t,
  type AssistantActionType,
  type AssistantResponse,
  type InviteRecord,
  type Participant,
  type RoomState,
  type StickyStatus,
  type UserRole,
  type WorkspaceMode,
} from '@elearningpad/shared';
import { createElearningPadClient } from '@elearningpad/sdk';
import { PadView } from '../features/pad/PadView';
import { TutorCockpitView } from '../features/tutor/TutorCockpitView';
import { WebRTCHuddlePanel } from '../features/rtc/WebRTCHuddlePanel';
import { AssistantPanel } from '../features/ai/AssistantPanel';
import { VoiceHubPanel } from '../features/voice/VoiceHubPanel';
import { GlobalLocaleWorldClockPanel } from '../features/i18n/GlobalLocaleWorldClockPanel';
import { LiveMediaPiPStudio, type RecordingClip } from '../features/media/LiveMediaPiPStudio';
import { ModalDialog } from '../components/ModalDialog';
import { UserAvatar } from '../components/UserAvatar';
import { ViewErrorBoundary } from '../components/ViewErrorBoundary';
import { useAuth } from '../lib/auth';
import {
  getReadableFontEnabled,
  getStoredColorScheme,
  setColorSchemePreference,
  setReadableFontEnabled,
  toggleQuickColorScheme,
  type ColorSchemePref,
} from '../lib/theme';
import { speakText, stopSpeaking, type VoiceCommandAction } from '../lib/speech-engine';

import BlackboardCanvasView from '../features/canvas/BlackboardCanvasView';
import LabWorkbenchView from '../features/ide/LabWorkbenchView';
import PMBoardView from '../features/pm/PMBoardView';
import ConnectMediaHubView from '../features/connect/ConnectMediaHubView';

interface StudioRoomPageProps {
  slug: string;
  onNavigate: (path: string) => void;
  onAnnounce: (msg: string) => void;
}

type SplitPaneOption = 'pad' | 'ide' | 'canvas' | 'tutor' | 'pm' | 'connect';

export function StudioRoomPage({ slug, onNavigate, onAnnounce }: StudioRoomPageProps) {
  const { session, user: authUser, logout, updateUserProfile } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const isEmbed = params.get('embed') === '1';
  const initialMode = (params.get('mode') as WorkspaceMode | null) ?? 'pad';
  const queryRole = params.get('role') as UserRole | null;
  const initialRole = queryRole ?? authUser?.role ?? 'host';

  const [room, setRoom] = useState<RoomState | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [connStatus, setConnStatus] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [mode, setMode] = useState<WorkspaceMode>(initialMode);
  const [splitLeft, setSplitLeft] = useState<SplitPaneOption>('pad');
  const [splitRight, setSplitRight] = useState<SplitPaneOption>('ide');
  const [railOpen, setRailOpen] = useState(!isEmbed);
  const [railTab, setRailTab] = useState<'voice' | 'assist' | 'global' | 'rtc' | 'chat'>('global');
  const [uiLang, setUiLang] = useState<string>(() => {
    try {
      return localStorage.getItem('aetherpad-ui-lang') || 'en';
    } catch {
      return 'en';
    }
  });
  const [utcNow, setUtcNow] = useState<string>(() => new Date().toISOString().slice(11, 16));
  const [pipOpen, setPipOpen] = useState(false);
  const [pipInitialAction, setPipInitialAction] = useState<'camera' | 'screen' | null>(null);
  const [recordings, setRecordings] = useState<RecordingClip[]>([]);

  const [reactToSpeech, setReactToSpeech] = useState(false);
  const [speechToSpeech, setSpeechToSpeech] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);

  const [highlightedLine, setHighlightedLine] = useState<number | null>(() => {
    const m = window.location.hash.match(/^#L(\d+)$/);
    return m ? Number(m[1]) : null;
  });

  const [assistantResponse, setAssistantResponse] = useState<AssistantResponse | null>(null);
  const [chatDraft, setChatDraft] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [inviteRole, setInviteRole] = useState<UserRole>('collaborator');
  const [activeInvite, setActiveInvite] = useState<InviteRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedInvite, setCopiedInvite] = useState(false);

  const [schemePref, setSchemePref] = useState<ColorSchemePref>(getStoredColorScheme);
  const [readableFont, setReadableFont] = useState<boolean>(getReadableFontEnabled);

  const [currentUser, setCurrentUser] = useState<Participant>(() => ({
    id: authUser?.id ?? `u-${Math.random().toString(36).slice(2, 8)}`,
    name: authUser?.name ?? 'Alex Rivera',
    pronouns: authUser?.pronouns ?? 'they/them',
    institution: authUser?.institution ?? 'AETHERPad Studio',
    role: initialRole,
    color: authUser?.color ?? AUTHOR_PALETTE[1],
    avatarUrl: authUser?.avatarUrl ?? generateAvatarDataUri(authUser?.name ?? 'Alex Rivera', AUTHOR_PALETTE[1], 1),
    sticky: 'green',
    online: true,
    joinedAt: new Date().toISOString(),
  }));

  const client = useMemo(
    () => createElearningPadClient({ serverUrl: window.location.origin, token: session?.token }),
    [session?.token]
  );
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uiLangMeta = getLanguageMeta(uiLang);

  const handleChangeUiLang = useCallback(
    (code: string) => {
      const meta = getLanguageMeta(code);
      setUiLang(meta.code);
      try {
        localStorage.setItem('aetherpad-ui-lang', meta.code);
      } catch {
        // Ignore storage errors
      }
      onAnnounce(`Interface language switched to ${meta.name} (${meta.dir.toUpperCase()}).`);
    },
    [onAnnounce]
  );

  useEffect(() => {
    document.documentElement.lang = uiLangMeta.bcp47;
    document.documentElement.dir = uiLangMeta.dir;
    return () => {
      document.documentElement.dir = 'ltr';
    };
  }, [uiLangMeta.bcp47, uiLangMeta.dir]);

  useEffect(() => {
    const id = setInterval(() => setUtcNow(new Date().toISOString().slice(11, 16)), 15000);
    return () => clearInterval(id);
  }, []);

  const announceWithSpeech = useCallback(
    (msg: string) => {
      onAnnounce(msg);
      if (reactToSpeech) {
        speakText(msg, { rate: speechRate, lang: uiLangMeta.bcp47 });
      }
    },
    [onAnnounce, reactToSpeech, speechRate, uiLangMeta.bcp47]
  );

  const openPiPWithAction = useCallback((action?: 'camera' | 'screen') => {
    setPipOpen(true);
    if (action) setPipInitialAction(action);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');

    const load = async () => {
      try {
        const fetched = await client.getRoom(slug);
        if (!cancelled) {
          setRoom(fetched);
          try {
            localStorage.setItem(`aetherpad-v2-cache:${slug}`, JSON.stringify(fetched));
          } catch {
            // Ignore quota errors
          }
        }
      } catch {
        let fallback: RoomState | null = null;
        try {
          const cached = localStorage.getItem(`aetherpad-v2-cache:${slug}`);
          if (cached) fallback = JSON.parse(cached) as RoomState;
        } catch {
          // Ignore
        }
        if (!fallback) {
          try {
            fallback = await client.createRoom({ slug, template: 'workshop-studio' });
          } catch {
            fallback = createRoomFromTemplate(slug, 'workshop-studio');
            setErrorMsg('Sync server offline — working in local offline PWA mode.');
          }
        }
        if (!cancelled) setRoom(fallback);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [client, slug]);

  useEffect(() => {
    const unsubState = client.on('room:state', (next) => {
      setRoom(next);
      try {
        localStorage.setItem(`aetherpad-v2-cache:${slug}`, JSON.stringify(next));
      } catch {
        // Ignore
      }
    });
    const unsubConn = client.on('connection:change', ({ status }) => setConnStatus(status));
    client.connectRoom(slug, currentUser);

    return () => {
      unsubState();
      unsubConn();
      client.disconnect();
    };
  }, [client, slug]);

  useEffect(() => {
    if (room) {
      document.title = `${room.title} (${mode.toUpperCase()}) | AETHERPad`;
    }
  }, [room, mode]);

  useEffect(() => {
    const onMsg = (evt: MessageEvent) => {
      if (!evt.data || typeof evt.data !== 'object') return;
      const { type, payload } = evt.data as { type?: string; payload?: Record<string, unknown> };
      if (type === 'elearningpad:set-mode' && payload?.mode) {
        setMode(payload.mode as WorkspaceMode);
      } else if (type === 'elearningpad:jump-line' && payload?.lineNumber) {
        setMode('pad');
        setHighlightedLine(Number(payload.lineNumber));
      }
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  useEffect(() => {
    if (!highlightedLine || mode !== 'pad' || !room) return;
    const targetLine = Math.min(highlightedLine, room.lines.length);
    const el = document.getElementById(`L${targetLine}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlightedLine, mode, room?.lines.length]);

  const updateRoom = useCallback(
    (updater: (prev: RoomState) => RoomState) => {
      setRoom((prev) => {
        if (!prev) return prev;
        const next = { ...updater(prev), updatedAt: new Date().toISOString() };
        try {
          localStorage.setItem(`aetherpad-v2-cache:${slug}`, JSON.stringify(next));
        } catch {
          // Ignore
        }
        if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
        syncTimerRef.current = setTimeout(() => {
          client.pushRoomState(next);
        }, 120);
        return next;
      });
    },
    [client, slug]
  );

  const handleSetSticky = (status: StickyStatus, note?: string) => {
    setCurrentUser((prev) => ({ ...prev, sticky: status, stickyNote: note }));
    updateRoom((prev) => {
      const exists = prev.participants.some((p) => p.id === currentUser.id);
      const participants = exists
        ? prev.participants.map((p) =>
            p.id === currentUser.id ? { ...p, sticky: status, stickyNote: note, online: true } : p
          )
        : [...prev.participants, { ...currentUser, sticky: status, stickyNote: note, online: true }];
      return { ...prev, participants };
    });
    announceWithSpeech(`Pacing status updated to ${status}.`);
  };

  const handleTriggerAssistant = async (
    action: AssistantActionType,
    code?: string,
    errOut?: string,
    customPrompt?: string
  ) => {
    if (!room) return;
    setRailOpen(true);
    setRailTab('assist');
    const req = {
      provider: 'local' as const,
      action,
      prompt: customPrompt ?? `Execute ${action}`,
      roomSlug: room.slug,
      context: {
        roomTitle: room.title,
        padLines: room.lines.map((l) => l.text),
        exerciseResponses: room.exercises.flatMap((e) =>
          e.responses.map((r) => ({ authorName: r.authorName, content: r.content }))
        ),
        code,
        errorOutput: errOut,
      },
    };
    try {
      const res = await client.runAssistant(req);
      setAssistantResponse(res);
      if (speechToSpeech) speakText(`${res.summary}. ${res.bullets[0] ?? ''}`, { rate: speechRate });
    } catch {
      const res = runLocalAssistant(req);
      setAssistantResponse(res);
      if (speechToSpeech) speakText(`${res.summary}. ${res.bullets[0] ?? ''}`, { rate: speechRate });
    }
  };

  const handleDictateToPad = (text: string) => {
    updateRoom((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          id: `l-voice-${Date.now()}`,
          lineNumber: prev.lines.length + 1,
          text,
          kind: 'bullet',
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorColor: currentUser.color,
          authorAvatarUrl: currentUser.avatarUrl,
          updatedAt: new Date().toISOString(),
        },
      ],
    }));
    announceWithSpeech('Dictated note added to collaborative pad.');
  };

  const handleVoiceCommand = (cmd: VoiceCommandAction, rawTranscript: string) => {
    if (cmd.type === 'switch-mode' && cmd.mode) {
      setMode(cmd.mode);
      announceWithSpeech(`Switched workspace to ${cmd.mode}.`);
      return;
    }
    if (cmd.type === 'set-sticky' && cmd.sticky) {
      handleSetSticky(cmd.sticky);
      return;
    }
    if (cmd.type === 'add-note' && cmd.text) {
      handleDictateToPad(cmd.text);
      setMode('pad');
      return;
    }
    if (cmd.type === 'ask-assistant') {
      void handleTriggerAssistant('ask', undefined, undefined, cmd.text || rawTranscript);
      return;
    }
    if (cmd.type === 'read-pad' && room) {
      speakText(`${room.title}. ${room.lines.slice(0, 6).map((l) => l.text).join('. ')}`, { rate: speechRate });
      return;
    }
    if (cmd.type === 'stop-speaking') {
      stopSpeaking();
      return;
    }
    if (cmd.type === 'open-pip') {
      setPipOpen(true);
      announceWithSpeech('Opened movable Picture-in-Picture presentation studio.');
      return;
    }
    if (cmd.type === 'start-timer') {
      updateRoom((prev) => ({ ...prev, timer: { ...prev.timer, running: true, updatedAt: new Date().toISOString() } }));
      announceWithSpeech('Started session countdown timer.');
      return;
    }
    handleDictateToPad(rawTranscript);
  };

  const handleProfilePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const nextAvatar = reader.result;
        setCurrentUser((u) => ({ ...u, avatarUrl: nextAvatar }));
        updateRoom((prev) => ({
          ...prev,
          participants: prev.participants.map((p) => (p.id === currentUser.id ? { ...p, avatarUrl: nextAvatar } : p)),
        }));
        announceWithSpeech('Updated profile photo.');
      }
    };
    reader.readAsDataURL(file);
  };

  const openInviteDialog = async (roleOverride?: UserRole) => {
    const targetRole = roleOverride ?? inviteRole;
    setInviteOpen(true);
    let invite: InviteRecord;
    try {
      invite = await client.createInvite(slug, targetRole, currentUser.name, 100);
    } catch {
      invite = {
        token: 'offline-local',
        roomSlug: slug,
        joinCode: `${slug.slice(0, 3).toUpperCase()}-LOCAL`,
        role: targetRole,
        createdBy: currentUser.name,
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        uses: 0,
        maxUses: 100,
      };
    }
    setActiveInvite(invite);
    const shareUrl = `${window.location.origin}/room/${encodeURIComponent(slug)}?role=${invite.role}&code=${invite.joinCode}`;
    try {
      const dataUrl = await QRCode.toDataURL(shareUrl, { width: 220, margin: 1 });
      setQrDataUrl(dataUrl);
    } catch {
      setQrDataUrl('');
    }
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatDraft.trim()) return;
    const text = chatDraft.trim();
    updateRoom((prev) => ({
      ...prev,
      chat: [
        ...prev.chat,
        {
          id: `ch-${Date.now()}`,
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorColor: currentUser.color,
          authorAvatarUrl: currentUser.avatarUrl,
          text,
          createdAt: new Date().toISOString(),
          channel: 'main',
        },
      ],
    }));
    setChatDraft('');
    if (reactToSpeech) speakText(`${currentUser.name} says: ${text}`, { rate: speechRate });
  };

  if (loading || !room) {
    return (
      <main id="main-content" className="container" style={{ padding: '48px 16px', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.35rem' }}>Loading workspace &ldquo;{slug}&rdquo;…</h1>
        <progress aria-label="Loading collaborative workspace" style={{ width: 240 }} />
      </main>
    );
  }

  const greenCount = room.participants.filter((p) => p.sticky === 'green').length;
  const yellowCount = room.participants.filter((p) => p.sticky === 'yellow').length;
  const redCount = room.participants.filter((p) => p.sticky === 'red').length;

  const shareUrl = activeInvite
    ? `${window.location.origin}/room/${encodeURIComponent(slug)}?role=${activeInvite.role}&code=${activeInvite.joinCode}`
    : `${window.location.origin}/room/${encodeURIComponent(slug)}`;

  const renderWorkspacePane = (pane: SplitPaneOption, compact = false) => {
    if (pane === 'pad') {
      return (
        <PadView
          room={room}
          currentUser={currentUser}
          highlightedLine={highlightedLine}
          speechRate={speechRate}
          onUpdateRoom={updateRoom}
          onSelectLine={(lineNum) => {
            setHighlightedLine(lineNum);
            window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#L${lineNum}`);
            navigator.clipboard?.writeText(window.location.href).catch(() => undefined);
            announceWithSpeech(`Copied deep link #L${lineNum}.`);
          }}
          onTriggerAssistant={(action) => void handleTriggerAssistant(action)}
          onAnnounce={announceWithSpeech}
        />
      );
    }
    if (pane === 'canvas') {
      return (
        <BlackboardCanvasView
          room={room}
          currentUser={currentUser}
          onUpdateRoom={updateRoom}
          onAnnounce={announceWithSpeech}
        />
      );
    }
    if (pane === 'ide') {
      return (
        <LabWorkbenchView
          room={room}
          currentUser={currentUser}
          compact={compact}
          onUpdateRoom={updateRoom}
          onAskAssistant={(action, code, err) => void handleTriggerAssistant(action, code, err)}
          onAnnounce={announceWithSpeech}
        />
      );
    }
    if (pane === 'pm') {
      return (
        <PMBoardView
          room={room}
          currentUser={currentUser}
          onUpdateRoom={updateRoom}
          onJumpToLine={(line) => {
            setHighlightedLine(line);
            setMode('pad');
          }}
          onTriggerAssistant={(action) => void handleTriggerAssistant(action)}
          onAnnounce={announceWithSpeech}
        />
      );
    }
    if (pane === 'tutor') {
      return (
        <TutorCockpitView
          room={room}
          currentUser={currentUser}
          speechRate={speechRate}
          onUpdateRoom={updateRoom}
          onSetSticky={handleSetSticky}
          onTriggerAssistant={(action) => void handleTriggerAssistant(action)}
          onAnnounce={announceWithSpeech}
        />
      );
    }
    return (
      <ConnectMediaHubView
        room={room}
        currentUser={currentUser}
        recordings={recordings}
        onOpenPiP={openPiPWithAction}
        onUpdateRoom={updateRoom}
        onAnnounce={announceWithSpeech}
      />
    );
  };

  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {!isEmbed && (
            <button type="button" className="btn btn-ghost btn-icon" onClick={() => onNavigate('/')} aria-label="Back to Studio Home">
              <ArrowLeft size={17} aria-hidden="true" />
            </button>
          )}
          <img src="/favicon.svg" alt="" width={26} height={26} />
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 800, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 230 }}>
              {room.title}
            </h1>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              <span className="mono">/{room.slug}</span>
              <span className={`badge ${connStatus === 'connected' ? 'badge-green' : 'badge-yellow'}`} style={{ padding: '0 6px' }}>
                {connStatus === 'connected' ? <Wifi size={10} aria-hidden="true" /> : <WifiOff size={10} aria-hidden="true" />}
                {connStatus === 'connected' ? t(uiLang, 'liveSync') : t(uiLang, 'offlineMode')}
              </span>
            </div>
          </div>
        </div>

        <nav aria-label="Workspace modes" className="mode-tabs desktop-mode-tabs" role="tablist">
          {(
            [
              { id: 'pad', label: t(uiLang, 'pad'), icon: FileText },
              { id: 'canvas', label: t(uiLang, 'blackboard'), icon: PenTool },
              { id: 'ide', label: t(uiLang, 'codeLab'), icon: Code2 },
              { id: 'pm', label: t(uiLang, 'pmBoard'), icon: Kanban },
              { id: 'tutor', label: t(uiLang, 'tutorPrompter'), icon: GraduationCap },
              { id: 'connect', label: t(uiLang, 'meetingsShare'), icon: Video },
              { id: 'split', label: t(uiLang, 'split'), icon: Columns2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="tab-btn"
              aria-selected={mode === id}
              onClick={() => {
                setMode(id);
                if (id === 'split') setRailOpen(false);
              }}
            >
              <Icon size={14} aria-hidden="true" /> {label}
            </button>
          ))}
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Live Participant Profile Avatar Stack */}
          <div style={{ display: 'inline-flex', alignItems: 'center', marginRight: 2 }} title={`${room.participants.length} participants in room`}>
            {room.participants.slice(0, 4).map((p, i) => (
              <span key={p.id} style={{ marginLeft: i === 0 ? 0 : -8 }}>
                <UserAvatar name={p.name} color={p.color} avatarUrl={p.avatarUrl} size={26} online={p.online} sticky={p.sticky} />
              </span>
            ))}
            {room.participants.length > 4 && (
              <span className="badge" style={{ marginLeft: 4 }}>+{room.participants.length - 4}</span>
            )}
          </div>

          <button type="button" className="btn btn-primary btn-sm" onClick={() => void openInviteDialog()}>
            <Share2 size={14} aria-hidden="true" /> {t(uiLang, 'inviteQR')}
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={() => setSchemePref(toggleQuickColorScheme())} aria-label="Toggle light and dark color scheme">
            <SunMoon size={15} aria-hidden="true" />
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={() => setSettingsOpen(true)} aria-label="Open profile photo, role and accessibility settings">
            <Settings size={15} aria-hidden="true" />
          </button>
          <button type="button" className={`btn btn-icon btn-sm ${railOpen ? 'btn-primary' : ''}`} aria-pressed={railOpen} onClick={() => setRailOpen((v) => !v)} aria-label="Toggle Voice, Assistant, WebRTC and Chat sidebar">
            <PanelRight size={15} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Persistent Live Presentation, Camera, Screen Recording, World Clock & Pacing Dock */}
      <div className="tutor-strip" role="region" aria-label="Live Presentation, World Clock, Recording and Pacing Bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className={`btn btn-sm ${pipOpen ? 'btn-primary' : ''}`} onClick={() => setPipOpen((v) => !v)}>
            <PictureInPicture2 size={14} aria-hidden="true" /> {pipOpen ? 'Hide PiP' : t(uiLang, 'movablePiP')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => openPiPWithAction('camera')}>
            <Camera size={14} aria-hidden="true" /> {t(uiLang, 'cameraMic')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => openPiPWithAction('screen')}>
            <Monitor size={14} aria-hidden="true" /> {t(uiLang, 'screenRecord')}
          </button>
          <button type="button" className="btn btn-sm" onClick={() => setMode('connect')}>
            <Video size={14} aria-hidden="true" /> {t(uiLang, 'meetingsShare')}
          </button>
          <button
            type="button"
            className={`btn btn-sm ${railOpen && railTab === 'global' ? 'btn-primary' : ''}`}
            onClick={() => {
              setRailOpen(true);
              setRailTab('global');
            }}
          >
            <Globe size={14} aria-hidden="true" /> {t(uiLang, 'worldClock')} · {uiLangMeta.code.toUpperCase()} · {utcNow} UTC
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t(uiLang, 'pacing')}:</span>
          <button type="button" className={`btn btn-sm ${currentUser.sticky === 'green' ? 'btn-primary' : ''}`} onClick={() => handleSetSticky('green')}>
            {t(uiLang, 'green')} ({greenCount})
          </button>
          <button type="button" className={`btn btn-sm ${currentUser.sticky === 'yellow' ? 'btn-primary' : ''}`} onClick={() => handleSetSticky('yellow', 'Could we pause or recap?')}>
            {t(uiLang, 'yellow')} ({yellowCount})
          </button>
          <button type="button" className={`btn btn-sm ${currentUser.sticky === 'red' ? 'btn-primary' : ''}`} onClick={() => handleSetSticky('red', 'Need Tutor Reviewer support')}>
            {t(uiLang, 'red')} ({redCount})
          </button>
          {errorMsg && <span className="badge badge-yellow">{errorMsg}</span>}
          <span className="badge">Role: {ROLE_PERMISSIONS[currentUser.role].label}</span>
          <span className="badge mono">
            {String(Math.floor(room.timer.remainingSec / 60)).padStart(2, '0')}:
            {String(room.timer.remainingSec % 60).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className={`studio-body ${railOpen ? '' : 'no-rail'}`}>
        <main id="main-content" className="studio-main">
          <ViewErrorBoundary fallbackTitle="Workspace view encountered a rendering error">
              {mode !== 'split' ? (
                renderWorkspacePane(mode, false)
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="card" style={{ padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <strong style={{ fontSize: '0.9rem' }}>
                      <Columns2 size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: 'var(--accent)' }} />
                      Dual Split Workspace
                    </strong>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600 }}>
                        Left Pane:
                        <select className="select" style={{ width: 150, padding: '4px 8px' }} value={splitLeft} onChange={(e) => setSplitLeft(e.target.value as SplitPaneOption)}>
                          <option value="pad">Collaborative Pad</option>
                          <option value="canvas">Blackboard</option>
                          <option value="tutor">Tutor &amp; Prompter</option>
                          <option value="ide">Code Lab</option>
                          <option value="connect">Meetings &amp; Share</option>
                        </select>
                      </label>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600 }}>
                        Right Pane:
                        <select className="select" style={{ width: 150, padding: '4px 8px' }} value={splitRight} onChange={(e) => setSplitRight(e.target.value as SplitPaneOption)}>
                          <option value="ide">Code Lab</option>
                          <option value="canvas">Blackboard</option>
                          <option value="tutor">Tutor &amp; Prompter</option>
                          <option value="connect">Meetings &amp; Share</option>
                          <option value="pm">PM Board</option>
                          <option value="pad">Collaborative Pad</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="split-layout-grid">
                    <div className="split-pane-box">
                      <ViewErrorBoundary fallbackTitle="Left split pane error">
                        {renderWorkspacePane(splitLeft, true)}
                      </ViewErrorBoundary>
                    </div>
                    <div className="split-pane-box">
                      <ViewErrorBoundary fallbackTitle="Right split pane error">
                        {renderWorkspacePane(splitRight, true)}
                      </ViewErrorBoundary>
                    </div>
                  </div>
                </div>
              )}
          </ViewErrorBoundary>
        </main>

        {railOpen && (
          <aside className="studio-rail" aria-label="Global Localization, World Clock, Voice, Study Assistant, WebRTC and Chat">
            <div style={{ padding: 6, borderBottom: '1px solid var(--border)', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 3 }}>
              <button type="button" className={`btn btn-sm ${railTab === 'global' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '4px 4px', fontSize: '0.74rem' }} onClick={() => setRailTab('global')}>
                <Globe size={12} aria-hidden="true" /> {t(uiLang, 'global')}
              </button>
              <button type="button" className={`btn btn-sm ${railTab === 'voice' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '4px 4px', fontSize: '0.74rem' }} onClick={() => setRailTab('voice')}>
                <AudioLines size={12} aria-hidden="true" /> {t(uiLang, 'voice')}
              </button>
              <button type="button" className={`btn btn-sm ${railTab === 'assist' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '4px 4px', fontSize: '0.74rem' }} onClick={() => setRailTab('assist')}>
                <Bot size={12} aria-hidden="true" /> {t(uiLang, 'study')}
              </button>
              <button type="button" className={`btn btn-sm ${railTab === 'rtc' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '4px 4px', fontSize: '0.74rem' }} onClick={() => setRailTab('rtc')}>
                <Radio size={12} aria-hidden="true" /> Live
              </button>
              <button type="button" className={`btn btn-sm ${railTab === 'chat' ? 'btn-primary' : 'btn-ghost'}`} style={{ padding: '4px 4px', fontSize: '0.74rem' }} onClick={() => setRailTab('chat')}>
                <MessageSquare size={12} aria-hidden="true" /> Chat
              </button>
            </div>

            <div style={{ padding: 12, overflowY: 'auto', flex: 1 }}>
              {railTab === 'global' && (
                <GlobalLocaleWorldClockPanel
                  room={room}
                  client={client}
                  uiLang={uiLang}
                  speechRate={speechRate}
                  onChangeUiLang={handleChangeUiLang}
                  onInsertToPad={handleDictateToPad}
                  onAnnounce={announceWithSpeech}
                />
              )}

              {railTab === 'voice' && (
                <VoiceHubPanel
                  room={room}
                  reactToSpeech={reactToSpeech}
                  speechToSpeech={speechToSpeech}
                  speechRate={speechRate}
                  onToggleReactToSpeech={setReactToSpeech}
                  onToggleSpeechToSpeech={setSpeechToSpeech}
                  onChangeSpeechRate={setSpeechRate}
                  onExecuteVoiceCommand={handleVoiceCommand}
                  onDictateToPad={handleDictateToPad}
                  onAnnounce={onAnnounce}
                />
              )}

              {railTab === 'assist' && (
                <AssistantPanel
                  room={room}
                  client={client}
                  latestResponse={assistantResponse}
                  speechToSpeech={speechToSpeech}
                  speechRate={speechRate}
                  onResponse={setAssistantResponse}
                  onUpdateRoom={updateRoom}
                  onAnnounce={onAnnounce}
                />
              )}

              {railTab === 'rtc' && (
                <WebRTCHuddlePanel
                  client={client}
                  roomSlug={room.slug}
                  peerId={currentUser.id}
                  displayName={currentUser.name}
                  onOpenPiP={() => setPipOpen(true)}
                  onAnnounce={announceWithSpeech}
                />
              )}

              {railTab === 'chat' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                    {room.chat.map((m) => (
                      <div key={m.id} style={{ padding: '8px 10px', borderRadius: 9, background: 'var(--surface-2)', borderLeft: `3px solid ${m.authorColor}`, fontSize: '0.84rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <UserAvatar name={m.authorName} color={m.authorColor} avatarUrl={m.authorAvatarUrl} size={20} />
                            <strong>{m.authorName}</strong>
                          </span>
                          <span className="badge" style={{ fontSize: '0.68rem' }}>{m.channel}</span>
                        </div>
                        <p style={{ margin: 0 }}>{m.text}</p>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={sendChat} style={{ display: 'flex', gap: 6 }}>
                    <label htmlFor="room-chat-input" className="visually-hidden">Send room chat message</label>
                    <input id="room-chat-input" className="input" value={chatDraft} onChange={(e) => setChatDraft(e.target.value)} placeholder="Message room or @mention..." />
                    <button type="submit" className="btn btn-primary btn-sm" aria-label="Send chat message">
                      <Send size={13} aria-hidden="true" />
                    </button>
                  </form>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Movable Floating Picture-in-Picture Presentation & Recording Studio */}
      <LiveMediaPiPStudio
        open={pipOpen}
        roomSlug={room.slug}
        initialAction={pipInitialAction}
        onClearInitialAction={() => setPipInitialAction(null)}
        onRecordingSaved={(clip) => setRecordings((prev) => [clip, ...prev])}
        onClose={() => setPipOpen(false)}
        onAnnounce={announceWithSpeech}
      />

      <nav aria-label="Mobile workspace navigation" className="mobile-nav">
        {(
          [
            { id: 'pad', label: t(uiLang, 'pad'), icon: FileText },
            { id: 'canvas', label: t(uiLang, 'blackboard'), icon: PenTool },
            { id: 'ide', label: t(uiLang, 'codeLab'), icon: Code2 },
            { id: 'tutor', label: t(uiLang, 'tutorPrompter'), icon: GraduationCap },
            { id: 'connect', label: t(uiLang, 'meetingsShare'), icon: Video },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" aria-selected={mode === id} onClick={() => setMode(id)}>
            <Icon size={18} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <ModalDialog open={inviteOpen} onClose={() => setInviteOpen(false)} title="Collaborative Invite & Mobile QR Join">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label htmlFor="invite-role-select" style={{ fontSize: '0.8rem', fontWeight: 700 }}>Invite Role Permission</label>
            <select
              id="invite-role-select"
              className="select"
              value={inviteRole}
              onChange={(e) => {
                const next = e.target.value as UserRole;
                setInviteRole(next);
                void openInviteDialog(next);
              }}
            >
              <option value="collaborator">Learner / Collaborator (Edit &amp; Run Code)</option>
              <option value="tutor-reviewer">Tutor Reviewer (Review &amp; Private Teleprompter)</option>
              <option value="ta">Co-Instructor / TA (Moderate &amp; Private Teleprompter)</option>
              <option value="reviewer">Reviewer (Comment &amp; Run Code)</option>
              <option value="observer">Observer (Read-Only)</option>
            </select>
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
            {qrDataUrl && (
              <img src={qrDataUrl} alt={`QR code to join room ${room.slug} on mobile`} width={176} height={176} style={{ borderRadius: 10, border: '1px solid var(--border)', background: '#ffffff', padding: 6 }} />
            )}
            <div style={{ flex: 1, minWidth: 200, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Mobile / Classroom Join Code</span>
                <div className="mono" style={{ fontSize: '1.4rem', fontWeight: 800 }}>
                  {activeInvite?.joinCode ?? 'COHORT-01'}
                </div>
              </div>
              <div className="mono" style={{ fontSize: '0.76rem', wordBreak: 'break-all', background: 'var(--surface-2)', padding: 8, borderRadius: 8 }}>
                {shareUrl}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl).catch(() => undefined);
                  setCopiedInvite(true);
                  setTimeout(() => setCopiedInvite(false), 1800);
                  announceWithSpeech('Copied collaborative invite link.');
                }}
              >
                <Copy size={15} aria-hidden="true" /> {copiedInvite ? 'Copied Invite Link!' : 'Copy Invite URL'}
              </button>
            </div>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Profile Photo, Role, Theme & Accessibility">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* Profile Photo Upload + Presets */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <UserAvatar name={currentUser.name} color={currentUser.color} avatarUrl={currentUser.avatarUrl} size={58} online />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
                <Upload size={14} aria-hidden="true" /> Upload Profile Photo
                <input type="file" accept="image/*" onChange={handleProfilePhotoUpload} className="visually-hidden" />
              </label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {AVATAR_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCurrentUser((u) => ({ ...u, avatarUrl: preset.url }));
                      updateUserProfile({ avatarUrl: preset.url });
                    }}
                    aria-label={`Choose ${preset.label} avatar`}
                    style={{ border: '1px solid var(--border)', borderRadius: '50%', padding: 0, background: 'transparent', cursor: 'pointer' }}
                  >
                    <img src={preset.url} alt="" width={28} height={28} style={{ borderRadius: '50%', display: 'block' }} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <div>
              <label htmlFor="prof-name" style={{ fontSize: '0.8rem', fontWeight: 700 }}>Display Name</label>
              <input
                id="prof-name"
                className="input"
                value={currentUser.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setCurrentUser((u) => ({ ...u, name }));
                  updateUserProfile({ name });
                }}
              />
            </div>
            <div>
              <label htmlFor="prof-role" style={{ fontSize: '0.8rem', fontWeight: 700 }}>Active Workspace Role</label>
              <select
                id="prof-role"
                className="select"
                value={currentUser.role}
                onChange={(e) => {
                  const role = e.target.value as UserRole;
                  setCurrentUser((u) => ({ ...u, role }));
                  updateUserProfile({ role });
                }}
              >
                <option value="host">Host / Instructor (Teleprompter Unlocked)</option>
                <option value="tutor-reviewer">Tutor Reviewer (Teleprompter Unlocked)</option>
                <option value="ta">Co-Instructor / TA (Teleprompter Unlocked)</option>
                <option value="collaborator">Learner / Collaborator (Teleprompter Hidden)</option>
                <option value="reviewer">Reviewer (Comment)</option>
                <option value="observer">Observer (Read-Only)</option>
              </select>
            </div>
          </div>

          <div>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, display: 'block', marginBottom: 6 }}>Author Highlight Color</span>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {AUTHOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    setCurrentUser((u) => ({ ...u, color: hex }));
                    updateUserProfile({ color: hex });
                  }}
                  aria-label={`Select author color ${hex}`}
                  aria-pressed={currentUser.color === hex}
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    border: currentUser.color === hex ? '3px solid var(--text)' : '1px solid var(--border)',
                    background: hex,
                    cursor: 'pointer',
                  }}
                />
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="settings-lang-select" style={{ fontSize: '0.8rem', fontWeight: 700 }}>App Language &amp; Localization (30 Languages + RTL)</label>
            <select
              id="settings-lang-select"
              className="select"
              value={uiLang}
              onChange={(e) => handleChangeUiLang(e.target.value)}
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} — {lang.name} ({lang.dir.toUpperCase()})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="scheme-select" style={{ fontSize: '0.8rem', fontWeight: 700 }}>Color Scheme (System / Light / Dark)</label>
            <select
              id="scheme-select"
              className="select"
              value={schemePref}
              onChange={(e) => {
                const next = e.target.value as ColorSchemePref;
                setSchemePref(next);
                setColorSchemePreference(next);
              }}
            >
              <option value="system">System Default (Follows OS)</option>
              <option value="light">Daylight Light Theme</option>
              <option value="dark">Studio Dark Theme</option>
            </select>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9rem', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={readableFont}
              onChange={(e) => {
                setReadableFont(e.target.checked);
                setReadableFontEnabled(e.target.checked);
              }}
            />
            Enable high-legibility / dyslexia-friendly spacing mode
          </label>

          {authUser && !isEmbed && (
            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Signed in as <strong>{authUser.email}</strong>
                {authUser.isGuest ? ' (Guest session)' : ''}
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={async () => {
                  setSettingsOpen(false);
                  await logout();
                  onAnnounce('Signed out of AETHERPad.');
                  onNavigate('/login');
                }}
              >
                <LogOut size={14} aria-hidden="true" /> Sign out
              </button>
            </div>
          )}
        </div>
      </ModalDialog>
    </div>
  );
}
