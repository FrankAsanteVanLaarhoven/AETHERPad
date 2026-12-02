import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  MonitorUp,
  PhoneCall,
  PhoneOff,
  Radio,
  Send,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { WebRTCMeshManager, type ElearningPadClient, type RemotePeerSnapshot } from '@elearningpad/sdk';

interface WebRTCHuddlePanelProps {
  client: ElearningPadClient;
  roomSlug: string;
  peerId: string;
  displayName: string;
  onOpenPiP: () => void;
  onAnnounce: (msg: string) => void;
}

export function WebRTCHuddlePanel({
  client,
  roomSlug,
  peerId,
  displayName,
  onOpenPiP,
  onAnnounce,
}: WebRTCHuddlePanelProps) {
  const managerRef = useRef<WebRTCMeshManager | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const [inHuddle, setInHuddle] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [peers, setPeers] = useState<RemotePeerSnapshot[]>([]);
  const [notice, setNotice] = useState<string>('');
  const [p2pLog, setP2pLog] = useState<string[]>([]);
  const [p2pDraft, setP2pDraft] = useState('');

  useEffect(() => {
    const mgr = new WebRTCMeshManager({
      client,
      roomSlug,
      peerId,
      displayName,
      onPeersChange: (nextPeers) => setPeers(nextPeers),
      onDataMessage: (from, payload) => {
        setP2pLog((prev) => [`[P2P ${from.slice(0, 6)}] ${JSON.stringify(payload)}`, ...prev].slice(0, 8));
      },
    });
    managerRef.current = mgr;
    return () => {
      mgr.leaveHuddle();
    };
  }, [client, roomSlug, peerId, displayName]);

  const join = async (withMedia: boolean) => {
    const mgr = managerRef.current;
    if (!mgr) return;
    const { stream, warning } = await mgr.joinHuddle({ audio: withMedia, video: false });
    setInHuddle(true);
    setAudioOn(mgr.mediaState.audio);
    setVideoOn(mgr.mediaState.video);
    setNotice(warning ?? (withMedia ? 'WebRTC Audio Huddle & P2P DataChannel active.' : 'WebRTC P2P DataChannel & Listen-Only Huddle active.'));
    if (localVideoRef.current && stream) {
      localVideoRef.current.srcObject = stream;
    }
    onAnnounce('Joined WebRTC room session.');
  };

  const leave = () => {
    managerRef.current?.leaveHuddle();
    setInHuddle(false);
    setAudioOn(false);
    setVideoOn(false);
    setScreenOn(false);
    setNotice('Left WebRTC session.');
  };

  const toggleScreen = async () => {
    const mgr = managerRef.current;
    if (!mgr) return;
    if (screenOn) {
      mgr.stopScreenShare();
      setScreenOn(false);
      return;
    }
    try {
      const stream = await mgr.startScreenShare();
      if (stream) {
        setScreenOn(true);
        if (localVideoRef.current) localVideoRef.current.srcObject = stream;
        onAnnounce('Started WebRTC screen broadcast.');
      }
    } catch {
      setNotice('Screen sharing cancelled or blocked by browser permissions.');
    }
  };

  const sendP2P = (e: React.FormEvent) => {
    e.preventDefault();
    if (!p2pDraft.trim() || !managerRef.current) return;
    const count = managerRef.current.broadcastData({ kind: 'p2p-note', from: displayName, text: p2pDraft.trim() });
    setP2pLog((prev) => [`[Sent P2P → ${count} peer(s)] ${p2pDraft.trim()}`, ...prev].slice(0, 8));
    setP2pDraft('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: '0.9rem' }}>
          <Radio size={15} aria-hidden="true" style={{ verticalAlign: '-2px', marginRight: 6, color: inHuddle ? 'var(--green)' : 'var(--accent)' }} />
          WebRTC Live Stream &amp; P2P
        </strong>
        <span className={`badge ${inHuddle ? 'badge-green' : ''}`}>
          <Wifi size={12} aria-hidden="true" /> {inHuddle ? `${peers.length} peer(s)` : 'Standby'}
        </span>
      </div>

      <button type="button" className="btn btn-sm" onClick={onOpenPiP}>
        <MonitorUp size={14} aria-hidden="true" /> Open Movable PiP &amp; Recorder Studio
      </button>

      {!inHuddle ? (
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void join(true)}>
            <PhoneCall size={14} aria-hidden="true" /> Join Audio Huddle
          </button>
          <button type="button" className="btn btn-sm" onClick={() => void join(false)}>
            P2P Data / Listen Only
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn btn-sm ${audioOn ? 'btn-primary' : ''}`}
              onClick={() => setAudioOn(Boolean(managerRef.current?.toggleAudio()))}
              aria-pressed={audioOn}
            >
              {audioOn ? <Mic size={14} aria-hidden="true" /> : <MicOff size={14} aria-hidden="true" />}
              {audioOn ? 'Mic On' : 'Muted'}
            </button>
            <button
              type="button"
              className={`btn btn-sm ${videoOn ? 'btn-primary' : ''}`}
              onClick={() => setVideoOn(Boolean(managerRef.current?.toggleVideo()))}
              aria-pressed={videoOn}
            >
              {videoOn ? <Video size={14} aria-hidden="true" /> : <VideoOff size={14} aria-hidden="true" />}
              Cam
            </button>
            <button
              type="button"
              className={`btn btn-sm ${screenOn ? 'btn-primary' : ''}`}
              onClick={() => void toggleScreen()}
              aria-pressed={screenOn}
            >
              <MonitorUp size={14} aria-hidden="true" /> Share
            </button>
            <button type="button" className="btn btn-sm" onClick={leave} aria-label="Leave WebRTC session">
              <PhoneOff size={14} aria-hidden="true" /> Leave
            </button>
          </div>

          {(videoOn || screenOn) && (
            <video ref={localVideoRef} autoPlay muted playsInline style={{ width: '100%', borderRadius: 8, background: '#020617', maxHeight: 150 }} />
          )}

          <form onSubmit={sendP2P} style={{ display: 'flex', gap: 6 }}>
            <label htmlFor="p2p-msg" className="visually-hidden">Send P2P DataChannel message</label>
            <input id="p2p-msg" className="input" value={p2pDraft} onChange={(e) => setP2pDraft(e.target.value)} placeholder="Broadcast P2P DataChannel ping..." />
            <button type="submit" className="btn btn-sm" aria-label="Send P2P message">
              <Send size={13} aria-hidden="true" />
            </button>
          </form>

          {peers.length > 0 && (
            <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: '0.78rem' }}>
              {peers.map((p) => (
                <li key={p.peerId} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
                  <span>{p.displayName}</span>
                  <span className="badge">{p.iceState}{p.dataChannelOpen ? ' • DC' : ''}</span>
                </li>
              ))}
            </ul>
          )}

          {p2pLog.length > 0 && (
            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', background: 'var(--surface-2)', padding: 6, borderRadius: 6 }}>
              {p2pLog.map((entry, idx) => (
                <div key={idx}>{entry}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {notice && <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-muted)' }}>{notice}</p>}
    </div>
  );
}
