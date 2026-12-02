import { useEffect, useState } from 'react';
import { ArrowLeft, Code2, Copy, Plug, Radio, Terminal } from 'lucide-react';
import { buildEmbedUrl, defaultPluginRegistry, registerElearningPadElement } from '@elearningpad/sdk';
import type { UserRole, WorkspaceMode } from '@elearningpad/shared';

interface SDKPlaygroundPageProps {
  onNavigate: (path: string) => void;
}

export default function SDKPlaygroundPage({ onNavigate }: SDKPlaygroundPageProps) {
  const [roomSlug, setRoomSlug] = useState('cohort-lab-01');
  const [mode, setMode] = useState<WorkspaceMode>('pad');
  const [role, setRole] = useState<UserRole>('tutor-reviewer');
  const [webrtc, setWebrtc] = useState(true);
  const [copied, setCopied] = useState(false);
  const [pluginTestOut, setPluginTestOut] = useState('');

  useEffect(() => {
    document.title = 'AETHERPad SDK Playground — Embed, WebRTC & Plugins';
    registerElearningPadElement();
  }, []);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5173';
  const embedUrl = buildEmbedUrl({
    appUrl: origin,
    roomSlug,
    mode,
    role,
    webrtc,
    lineNumber: 6,
  });

  const webComponentSnippet = `<script type="module">
  import { registerElearningPadElement } from '@elearningpad/sdk';
  registerElearningPadElement();
</script>

<elearningpad-studio
  app-url="${origin}"
  room="${roomSlug}"
  mode="${mode}"
  role="${role}"
  line="6"
  webrtc="${webrtc ? 'true' : 'false'}"
  height="640px"
></elearningpad-studio>`;

  const clientSnippet = `import { createElearningPadClient, WebRTCMeshManager } from '@elearningpad/sdk';

const client = createElearningPadClient({ serverUrl: '${origin}' });
client.connectRoom('${roomSlug}', { name: 'Instructor', role: 'host' });

const rtc = new WebRTCMeshManager({
  client,
  roomSlug: '${roomSlug}',
  peerId: crypto.randomUUID(),
  displayName: 'Instructor',
});
await rtc.joinHuddle({ audio: true, video: false });`;

  const testPluginRegistration = () => {
    defaultPluginRegistry.registerDevOpsCommand({
      command: 'slo-check',
      description: 'Check checkout-api error budget burn rate',
      run: (args) => `SLO OK for ${args[0] ?? 'checkout-api'}: 99.96% (budget remaining: 82%)`,
    });
    const out = defaultPluginRegistry.runDevOpsCommand('slo-check', ['checkout-api']);
    setPluginTestOut(out ?? 'Registered');
  };

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <header className="topbar">
        <div className="topbar-inner container">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="btn btn-sm" onClick={() => onNavigate('/')}>
              <ArrowLeft size={14} aria-hidden="true" /> Studio Home
            </button>
            <span className="brand">
              <Plug size={18} aria-hidden="true" style={{ color: 'var(--accent)' }} />
              AETHERPad SDK Playground
            </span>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onNavigate(`/room/${roomSlug}`)}>
            Open Full Room
          </button>
        </div>
      </header>

      <main id="main-content" className="container" style={{ padding: '24px 16px 48px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <section>
          <h1 style={{ margin: '0 0 8px' }}>Embeddable Studio, WebRTC Mesh &amp; Plugin SDK</h1>
          <p style={{ margin: 0, color: 'var(--text-muted)', maxWidth: '70ch' }}>
            Embed AETHERPad into any LMS, university portal, R&amp;D workspace, or CloudOps dashboard using the standard{' '}
            <code>&lt;elearningpad-studio&gt;</code> Web Component, or automate rooms programmatically with <code>@elearningpad/sdk</code>.
          </p>
        </section>

        <section className="card" style={{ padding: 18, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          <div>
            <label htmlFor="sdk-room" style={{ fontSize: '0.78rem', fontWeight: 700 }}>Room Slug</label>
            <select id="sdk-room" className="select" value={roomSlug} onChange={(e) => setRoomSlug(e.target.value)}>
              <option value="cohort-lab-01">cohort-lab-01 (Workshop)</option>
              <option value="cloudops-drill-01">cloudops-drill-01 (CloudOps)</option>
              <option value="rd-lab-01">rd-lab-01 (R&amp;D Lab)</option>
              <option value="team-sprint-01">team-sprint-01 (Product Agile)</option>
            </select>
          </div>
          <div>
            <label htmlFor="sdk-mode" style={{ fontSize: '0.78rem', fontWeight: 700 }}>Default Mode</label>
            <select id="sdk-mode" className="select" value={mode} onChange={(e) => setMode(e.target.value as WorkspaceMode)}>
              <option value="pad">Collaborative Pad</option>
              <option value="canvas">Blackboard</option>
              <option value="ide">Code &amp; Data Lab</option>
              <option value="pm">PM Kanban</option>
              <option value="tutor">Tutor &amp; Review</option>
            </select>
          </div>
          <div>
            <label htmlFor="sdk-role" style={{ fontSize: '0.78rem', fontWeight: 700 }}>Embedded Role</label>
            <select id="sdk-role" className="select" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
              <option value="tutor-reviewer">Tutor Reviewer</option>
              <option value="collaborator">Learner / Collaborator</option>
              <option value="host">Host / Instructor</option>
              <option value="observer">Observer (Read-Only)</option>
            </select>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button type="button" className={`btn ${webrtc ? 'btn-primary' : ''}`} style={{ width: '100%' }} aria-pressed={webrtc} onClick={() => setWebrtc((v) => !v)}>
              <Radio size={15} aria-hidden="true" /> WebRTC: {webrtc ? 'Enabled' : 'Disabled'}
            </button>
          </div>
        </section>

        <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>
                <Code2 size={16} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
                Web Component Snippet
              </h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  navigator.clipboard?.writeText(webComponentSnippet).catch(() => undefined);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
              >
                <Copy size={13} aria-hidden="true" /> {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <pre className="mono" style={{ margin: 0, fontSize: '0.78rem', overflowX: 'auto', background: 'var(--surface-2)', padding: 12, borderRadius: 8 }}>
              {webComponentSnippet}
            </pre>
          </div>

          <div className="card" style={{ padding: 16 }}>
            <h2 style={{ margin: 0, marginBottom: 8, fontSize: '1rem' }}>
              <Terminal size={16} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6 }} />
              TypeScript Client, WebRTC &amp; Plugin API
            </h2>
            <pre className="mono" style={{ margin: '0 0 10px', fontSize: '0.78rem', overflowX: 'auto', background: 'var(--surface-2)', padding: 12, borderRadius: 8 }}>
              {clientSnippet}
            </pre>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm btn-primary" onClick={testPluginRegistration}>
                Test Custom DevOps Plugin (`slo-check`)
              </button>
              {pluginTestOut && <span className="badge badge-green mono">{pluginTestOut}</span>}
            </div>
          </div>
        </section>

        <section className="card" style={{ padding: 16 }}>
          <h2 style={{ margin: '0 0 10px', fontSize: '1rem' }}>Live Embedded Preview (`iframe` Bridge)</h2>
          <p className="mono" style={{ margin: '0 0 10px', fontSize: '0.76rem', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
            {embedUrl}
          </p>
          <iframe title={`Embedded AETHERPad preview for ${roomSlug}`} src={embedUrl} style={{ width: '100%', height: 520, border: '1px solid var(--border-strong)', borderRadius: 10 }} />
        </section>
      </main>
    </div>
  );
}
