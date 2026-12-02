import { useRef, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Film,
  HardDrive,
  MessageSquareShare,
  Play,
  Plus,
  Send,
  Share2,
  Upload,
  Video,
} from 'lucide-react';
import type { Participant, RoomState } from '@elearningpad/shared';
import type { RecordingClip } from '../media/LiveMediaPiPStudio';

interface ConnectMediaHubViewProps {
  room: RoomState;
  currentUser: Participant;
  recordings: RecordingClip[];
  onOpenPiP: (action?: 'camera' | 'screen') => void;
  onUpdateRoom: (updater: (prev: RoomState) => RoomState) => void;
  onAnnounce: (msg: string) => void;
}

type MeetingPlatform = 'jitsi-embed' | 'zoom' | 'teams' | 'meet' | 'custom';

function toEmbeddableVideoUrl(raw: string): { kind: 'iframe' | 'video'; src: string } | null {
  const url = raw.trim();
  if (!url) return null;
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (yt) return { kind: 'iframe', src: `https://www.youtube-nocookie.com/embed/${yt[1]}` };
  const vimeo = url.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { kind: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}` };
  if (/^https?:\/\/.+\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(url) || url.startsWith('blob:')) {
    return { kind: 'video', src: url };
  }
  if (/^https?:\/\//i.test(url)) return { kind: 'iframe', src: url };
  return null;
}

export default function ConnectMediaHubView({
  room,
  currentUser,
  recordings,
  onOpenPiP,
  onUpdateRoom,
  onAnnounce,
}: ConnectMediaHubViewProps) {
  // 1. Dedicated In-App Meeting Window state
  const [meetingPlatform, setMeetingPlatform] = useState<MeetingPlatform>('jitsi-embed');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [activeMeetingSrc, setActiveMeetingSrc] = useState<string>('');
  const [meetingNote, setMeetingNote] = useState('');
  const [meetingStatus, setMeetingStatus] = useState('Choose a meeting platform to launch a dedicated in-app window or companion stage without leaving AETHERPad.');

  // 2. Video Player & Live Stream state
  const [streamInput, setStreamInput] = useState('');
  const [activeMedia, setActiveMedia] = useState<{ kind: 'iframe' | 'video'; src: string; title: string } | null>(null);
  const [timestampNote, setTimestampNote] = useState('');
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);

  // 3. Connectors (Slack, Microsoft Teams, Notion, Cloud Drives)
  const [slackWebhook, setSlackWebhook] = useState('');
  const [teamsWebhook, setTeamsWebhook] = useState('');
  const [notionToken, setNotionToken] = useState('');
  const [notionPageId, setNotionPageId] = useState('');
  const [connectorStatus, setConnectorStatus] = useState('');

  const buildRoomMarkdown = () =>
    [
      `# ${room.title}`,
      `> ${room.subtitle}`,
      '',
      '## Collaborative Pad',
      ...room.lines.map((l) => `- [L${l.lineNumber}] (${l.authorName}) ${l.text}`),
      '',
      '## People & Groups',
      ...room.attendance.map((a) => `- ${a.name} (${a.role}${a.group ? ` — ${a.group}` : ''})`),
      '',
      '## Action Items',
      ...room.kanbanCards.map((c) => `- [${c.column.toUpperCase()}] ${c.title} (${c.assignee})`),
    ].join('\n');

  // Launch Dedicated In-App Meeting Stage
  const launchMeetingWindow = () => {
    const cleanRoom = room.slug.replace(/[^a-zA-Z0-9_-]/g, '');
    if (meetingPlatform === 'jitsi-embed') {
      const url = `https://meet.jit.si/AETHERPad-${cleanRoom}`;
      setActiveMeetingSrc(url);
      setMeetingStatus('Live Jitsi/WebRTC Meeting Stage embedded inside AETHERPad.');
      return;
    }

    const custom = meetingUrl.trim();
    if (!custom) {
      const defaults: Record<Exclude<MeetingPlatform, 'jitsi-embed'>, string> = {
        zoom: 'https://zoom.us/join',
        teams: 'https://teams.microsoft.com/',
        meet: 'https://meet.google.com/new',
        custom: '',
      };
      const target = defaults[meetingPlatform];
      if (!target) {
        setMeetingStatus('Paste a Zoom, Microsoft Teams, Google Meet, or live stream URL first.');
        return;
      }
      window.open(target, 'aetherpad-meeting-window', 'popup=yes,width=1080,height=720');
      setMeetingStatus(`Opened dedicated ${meetingPlatform.toUpperCase()} companion window alongside AETHERPad.`);
      return;
    }

    if (meetingPlatform === 'zoom' || meetingPlatform === 'teams' || meetingPlatform === 'meet') {
      // Zoom/Teams/Meet often block iframes via X-Frame-Options; offer BOTH embedded try AND dedicated docked popup window
      setActiveMeetingSrc(custom);
      setMeetingStatus(
        `Loaded ${meetingPlatform.toUpperCase()} link in stage below. If ${meetingPlatform.toUpperCase()} blocks iframe embedding via browser security headers, click "Pop-Out Dedicated Window" to keep it docked beside your Pad.`
      );
    } else {
      setActiveMeetingSrc(custom);
      setMeetingStatus('Loaded custom meeting/stream URL inside the dedicated AETHERPad stage.');
    }
  };

  const popOutMeetingCompanion = () => {
    const target =
      activeMeetingSrc ||
      meetingUrl.trim() ||
      (meetingPlatform === 'zoom'
        ? 'https://zoom.us/join'
        : meetingPlatform === 'teams'
          ? 'https://teams.microsoft.com/'
          : meetingPlatform === 'meet'
            ? 'https://meet.google.com/new'
            : `https://meet.jit.si/AETHERPad-${room.slug}`);
    window.open(target, 'aetherpad-meeting-window', 'popup=yes,width=1080,height=720');
    setMeetingStatus('Opened dedicated side-by-side meeting window.');
  };

  const appendNoteToPad = (text: string) => {
    if (!text.trim()) return;
    onUpdateRoom((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          id: `l-meet-${Date.now()}`,
          lineNumber: prev.lines.length + 1,
          text: text.trim(),
          kind: 'bullet',
          authorId: currentUser.id,
          authorName: currentUser.name,
          authorColor: currentUser.color,
          authorAvatarUrl: currentUser.avatarUrl,
          updatedAt: new Date().toISOString(),
        },
      ],
    }));
    onAnnounce('Added live meeting/video note to collaborative Pad.');
  };

  const handleUploadVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setActiveMedia({ kind: 'video', src: url, title: file.name });
    onAnnounce(`Loaded video "${file.name}" into Video Player.`);
  };

  const handleLoadStreamUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = toEmbeddableVideoUrl(streamInput);
    if (!parsed) return;
    setActiveMedia({ ...parsed, title: streamInput.trim() });
  };

  const addVideoTimestampNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timestampNote.trim()) return;
    const curSec = Math.floor(videoPlayerRef.current?.currentTime ?? 0);
    const stamp = `${String(Math.floor(curSec / 60)).padStart(2, '0')}:${String(curSec % 60).padStart(2, '0')}`;
    appendNoteToPad(`[Video ${stamp}] ${timestampNote.trim()}`);
    setTimestampNote('');
  };

  // Connectors: Slack, Teams, Notion
  const sendWebhook = async (target: 'slack' | 'teams', webhookUrl: string) => {
    const message = buildRoomMarkdown();
    if (!webhookUrl.trim()) {
      navigator.clipboard?.writeText(message).catch(() => undefined);
      setConnectorStatus(`No ${target.toUpperCase()} webhook URL entered yet — copied formatted message to clipboard so you can paste directly into ${target.toUpperCase()}!`);
      return;
    }
    try {
      const resp = await fetch('/api/connectors/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, webhookUrl, title: room.title, message }),
      });
      const json = (await resp.json()) as { ok?: boolean; message?: string };
      if (!resp.ok) throw new Error(json.message || 'Delivery failed');
      setConnectorStatus(`Delivered workspace summary to ${target.toUpperCase()} successfully.`);
      onAnnounce(`Shared workspace to ${target}.`);
    } catch (err) {
      setConnectorStatus(`Could not push to ${target.toUpperCase()}: ${String(err)}`);
    }
  };

  const pushToNotion = async () => {
    const content = buildRoomMarkdown();
    if (!notionToken.trim() || !notionPageId.trim()) {
      navigator.clipboard?.writeText(content).catch(() => undefined);
      setConnectorStatus('No Notion token/Page ID entered — copied Notion-ready Markdown to clipboard!');
      return;
    }
    try {
      const resp = await fetch('/api/connectors/notion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: notionToken, parentPageId: notionPageId, title: room.title, content }),
      });
      const json = (await resp.json()) as { ok?: boolean; url?: string; message?: string };
      if (!resp.ok) throw new Error(json.message || 'Notion push failed');
      setConnectorStatus(`Published page to Notion${json.url ? ` (${json.url})` : ''}!`);
    } catch (err) {
      setConnectorStatus(`Notion connector notice: ${String(err)}`);
    }
  };

  // Multi-Format Universal Export
  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    onAnnounce(`Exported ${filename}.`);
  };

  const exportFormat = (fmt: 'md' | 'html' | 'doc' | 'json' | 'csv' | 'ipynb') => {
    const md = buildRoomMarkdown();
    if (fmt === 'md') return downloadFile(`${room.slug}.md`, md, 'text/markdown;charset=utf-8');
    if (fmt === 'json') return downloadFile(`${room.slug}.json`, JSON.stringify(room, null, 2), 'application/json');
    if (fmt === 'csv') {
      const csv = [
        'Name,Pronouns,Institution,Role,Group',
        ...room.attendance.map((a) => [a.name, a.pronouns, a.institution, a.role, a.group || 'Main Cohort'].map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')),
      ].join('\n');
      return downloadFile(`${room.slug}-roster.csv`, csv, 'text/csv;charset=utf-8');
    }
    if (fmt === 'ipynb') {
      const nb = {
        nbformat: 4,
        nbformat_minor: 5,
        metadata: { kernelspec: { display_name: 'Python 3', language: 'python', name: 'python3' } },
        cells: room.notebookCells.map((c) => ({
          cell_type: c.type === 'markdown' ? 'markdown' : 'code',
          metadata: { title: c.title },
          source: c.code.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
          outputs: [],
          execution_count: null,
        })),
      };
      return downloadFile(`${room.slug}.ipynb`, JSON.stringify(nb, null, 2), 'application/x-ipynb+json');
    }
    const htmlDoc = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${room.title}</title><style>body{font-family:system-ui,sans-serif;max-width:820px;margin:32px auto;line-height:1.6;padding:0 16px}</style></head><body><h1>${room.title}</h1><p>${room.subtitle}</p><h2>Pad Notes</h2><ul>${room.lines.map((l) => `<li><strong>[L${l.lineNumber} ${l.authorName}]</strong> ${l.text}</li>`).join('')}</ul><h2>Action Items</h2><ul>${room.kanbanCards.map((c) => `<li>[${c.column}] ${c.title} (${c.assignee})</li>`).join('')}</ul></body></html>`;
    if (fmt === 'doc') return downloadFile(`${room.slug}.doc`, htmlDoc, 'application/msword');
    return downloadFile(`${room.slug}.html`, htmlDoc, 'text/html;charset=utf-8');
  };

  const nativeOSShare = async () => {
    const md = buildRoomMarkdown();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: room.title, text: md.slice(0, 600), url: window.location.href });
        setConnectorStatus('Shared via device Share Sheet.');
        return;
      } catch {
        // Cancelled
      }
    }
    navigator.clipboard?.writeText(`${room.title}\n${window.location.href}\n\n${md}`).catch(() => undefined);
    setConnectorStatus('Copied shareable link & workspace summary to clipboard.');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)', maxWidth: 1120, margin: '0 auto' }}>
      {/* 1. Dedicated In-App Meeting Window (Zoom, Teams, Meet, WebRTC/Jitsi) */}
      <section className="card" style={{ padding: 'var(--space-5)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Video size={19} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              Dedicated In-App Meeting Window (Zoom, Microsoft Teams, Google Meet &amp; Live WebRTC)
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Connect live video calls and take synced Pad notes side-by-side without leaving AETHERPad.
            </p>
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => onOpenPiP('camera')}>
              Launch Camera PiP
            </button>
            <button type="button" className="btn btn-sm" onClick={() => onOpenPiP('screen')}>
              Launch Screen Recorder
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          {(
            [
              ['jitsi-embed', 'Built-in Live Stage (Embed)'],
              ['zoom', 'Zoom'],
              ['teams', 'Microsoft Teams'],
              ['meet', 'Google Meet'],
              ['custom', 'Custom Stream / URL'],
            ] as Array<[MeetingPlatform, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`btn btn-sm ${meetingPlatform === id ? 'btn-primary' : ''}`}
              onClick={() => setMeetingPlatform(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <label htmlFor="meeting-url-input" className="visually-hidden">Meeting or stream invite URL</label>
          <input
            id="meeting-url-input"
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            value={meetingUrl}
            onChange={(e) => setMeetingUrl(e.target.value)}
            placeholder={
              meetingPlatform === 'zoom'
                ? 'Paste Zoom meeting link (https://zoom.us/j/...)'
                : meetingPlatform === 'teams'
                  ? 'Paste Microsoft Teams meeting link (https://teams.microsoft.com/l/meetup-join/...)'
                  : meetingPlatform === 'meet'
                    ? 'Paste Google Meet link (https://meet.google.com/...)'
                    : 'Optional custom meeting or webinar URL...'
            }
          />
          <button type="button" className="btn btn-primary" onClick={launchMeetingWindow}>
            Open In Dedicated Stage
          </button>
          <button type="button" className="btn" onClick={popOutMeetingCompanion}>
            <ExternalLink size={14} aria-hidden="true" /> Pop-Out Docked Window
          </button>
        </div>

        <p style={{ margin: '0 0 12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{meetingStatus}</p>

        {activeMeetingSrc && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 0.9fr)', gap: 12 }}>
            <iframe
              title="Dedicated In-App Meeting Stage"
              src={activeMeetingSrc}
              allow="camera; microphone; fullscreen; display-capture"
              style={{ width: '100%', height: 420, border: '1px solid var(--border-strong)', borderRadius: 12, background: '#020617' }}
            />
            <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 12, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <strong style={{ fontSize: '0.88rem' }}>Live Meeting Notes → Pad</strong>
              <label htmlFor="meeting-quick-note" className="visually-hidden">Meeting note</label>
              <textarea
                id="meeting-quick-note"
                className="textarea"
                style={{ flex: 1 }}
                value={meetingNote}
                onChange={(e) => setMeetingNote(e.target.value)}
                placeholder="Capture decisions or action items from your Zoom / Teams / Meet call straight into the collaborative Pad..."
              />
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  appendNoteToPad(`[${meetingPlatform.toUpperCase()} Meeting] ${meetingNote}`);
                  setMeetingNote('');
                }}
              >
                <Plus size={14} aria-hidden="true" /> Append Note to Pad
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 2. Video Player, Recordings Playback & Live Stream Deck */}
      <section className="card" style={{ padding: 'var(--space-5)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Film size={19} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              Video Player, Session Recordings &amp; Live Streaming Deck
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Play recorded lectures, upload MP4/WebM files, or stream videos with live timestamped notes synced to the Pad.
            </p>
          </div>
          <label className="btn btn-sm btn-primary" style={{ cursor: 'pointer' }}>
            <Upload size={14} aria-hidden="true" /> Upload Video (.mp4 / .webm)
            <input type="file" accept="video/*" onChange={handleUploadVideo} className="visually-hidden" />
          </label>
        </div>

        <form onSubmit={handleLoadStreamUrl} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
          <label htmlFor="video-stream-url" className="visually-hidden">Video or live stream URL</label>
          <input
            id="video-stream-url"
            className="input"
            style={{ flex: 1, minWidth: 240 }}
            value={streamInput}
            onChange={(e) => setStreamInput(e.target.value)}
            placeholder="Paste MP4/WebM URL, YouTube, Vimeo, or live stream embed URL..."
          />
          <button type="submit" className="btn btn-primary">
            <Play size={14} aria-hidden="true" /> Load Stream
          </button>
        </form>

        {recordings.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {recordings.map((clip) => (
              <button
                key={clip.id}
                type="button"
                className="btn btn-sm"
                onClick={() => setActiveMedia({ kind: 'video', src: clip.url, title: clip.label })}
              >
                <Play size={12} aria-hidden="true" /> Play Recording: {clip.label}
              </button>
            ))}
          </div>
        )}

        {activeMedia ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ borderRadius: 12, overflow: 'hidden', background: '#020617', border: '1px solid var(--border-strong)' }}>
              {activeMedia.kind === 'video' ? (
                <video ref={videoPlayerRef} src={activeMedia.src} controls style={{ width: '100%', maxHeight: 420, display: 'block' }} />
              ) : (
                <iframe
                  title={`Video stream: ${activeMedia.title}`}
                  src={activeMedia.src}
                  allow="autoplay; fullscreen; picture-in-picture"
                  style={{ width: '100%', height: 420, border: 0, display: 'block' }}
                />
              )}
            </div>
            <form onSubmit={addVideoTimestampNote} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <label htmlFor="ts-note" className="visually-hidden">Timestamped video note</label>
              <input id="ts-note" className="input" style={{ flex: 1, minWidth: 220 }} value={timestampNote} onChange={(e) => setTimestampNote(e.target.value)} placeholder="Add a timestamped note from this video directly into the Pad..." />
              <button type="submit" className="btn btn-primary btn-sm">Add Timestamp Note</button>
            </form>
          </div>
        ) : (
          <div style={{ padding: 20, borderRadius: 10, background: 'var(--surface-2)', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Upload a video, paste a stream link above, or record your Camera/Screen in the movable PiP Studio to play back here.
          </div>
        )}
      </section>

      {/* 3. External Connectors: Slack, Microsoft Teams, Notion, Cloud Drives & Universal Export */}
      <section className="card" style={{ padding: 'var(--space-5)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <MessageSquareShare size={19} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              Integrations &amp; Share Anywhere Hub (Slack, Teams, Notion, Cloud Drives &amp; Any Format)
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Push live project summaries directly to Slack, Microsoft Teams, or Notion, or export in any document, data, or notebook format.
            </p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void nativeOSShare()}>
            <Share2 size={14} aria-hidden="true" /> Device Share Sheet
          </button>
        </div>

        {connectorStatus && (
          <div style={{ marginBottom: 14, padding: '10px 12px', borderRadius: 10, background: 'var(--accent-soft)', fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            <span>{connectorStatus}</span>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 18 }}>
          {/* Slack Connector */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong>Slack Connector</strong>
            <label htmlFor="slack-webhook" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Incoming Webhook URL (optional)</label>
            <input id="slack-webhook" className="input" value={slackWebhook} onChange={(e) => setSlackWebhook(e.target.value)} placeholder="https://hooks.slack.com/services/..." />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void sendWebhook('slack', slackWebhook)}>
              <Send size={13} aria-hidden="true" /> Send / Copy to Slack
            </button>
          </div>

          {/* Microsoft Teams Connector */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong>Microsoft Teams Connector</strong>
            <label htmlFor="teams-webhook" style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Teams Incoming Webhook URL (optional)</label>
            <input id="teams-webhook" className="input" value={teamsWebhook} onChange={(e) => setTeamsWebhook(e.target.value)} placeholder="https://outlook.office.com/webhook/..." />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void sendWebhook('teams', teamsWebhook)}>
              <Send size={13} aria-hidden="true" /> Send / Copy to Teams
            </button>
          </div>

          {/* Notion Connector */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong>Notion Connector</strong>
            <label htmlFor="notion-token" className="visually-hidden">Notion Integration Token</label>
            <input id="notion-token" type="password" className="input" value={notionToken} onChange={(e) => setNotionToken(e.target.value)} placeholder="Notion secret token (secret_...)" autoComplete="off" />
            <label htmlFor="notion-page-id" className="visually-hidden">Notion Parent Page ID</label>
            <input id="notion-page-id" className="input" value={notionPageId} onChange={(e) => setNotionPageId(e.target.value)} placeholder="Parent Page ID" />
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void pushToNotion()}>
              <Send size={13} aria-hidden="true" /> Push / Copy to Notion
            </button>
          </div>

          {/* Cloud Drives Connector */}
          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, background: 'var(--surface-2)', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <strong>Cloud Drives (Google Drive, OneDrive, Dropbox)</strong>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Export your workspace in any format below, then open your cloud drive directly:
            </p>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <a className="btn btn-sm" href="https://drive.google.com/drive/my-drive" target="_blank" rel="noreferrer">
                <Cloud size={13} aria-hidden="true" /> Google Drive
              </a>
              <a className="btn btn-sm" href="https://onedrive.live.com/" target="_blank" rel="noreferrer">
                <HardDrive size={13} aria-hidden="true" /> OneDrive
              </a>
              <a className="btn btn-sm" href="https://www.dropbox.com/home" target="_blank" rel="noreferrer">
                <Cloud size={13} aria-hidden="true" /> Dropbox
              </a>
            </div>
          </div>
        </div>

        {/* Universal Any-Format Export Bar */}
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
          <strong style={{ fontSize: '0.86rem', display: 'block', marginBottom: 8 }}>Export &amp; Share Project Content in Any Format</strong>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('md')}>
              <FileText size={14} aria-hidden="true" /> Markdown (.md)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('html')}>
              <Download size={14} aria-hidden="true" /> Web Report (.html)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('doc')}>
              <FileText size={14} aria-hidden="true" /> Word Doc (.doc)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('ipynb')}>
              <Download size={14} aria-hidden="true" /> Notebook (.ipynb)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('csv')}>
              <FileSpreadsheet size={14} aria-hidden="true" /> People &amp; Groups (.csv)
            </button>
            <button type="button" className="btn btn-sm" onClick={() => exportFormat('json')}>
              <FileJson size={14} aria-hidden="true" /> Full Workspace (.json)
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                navigator.clipboard?.writeText(buildRoomMarkdown()).catch(() => undefined);
                setConnectorStatus('Copied full project Markdown to clipboard.');
              }}
            >
              <Copy size={14} aria-hidden="true" /> Copy Full Summary
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
