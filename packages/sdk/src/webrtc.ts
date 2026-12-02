import type { ElearningPadClient } from './client.js';

export interface PeerMediaState {
  audio: boolean;
  video: boolean;
  screen: boolean;
}

export interface RemotePeerSnapshot {
  peerId: string;
  displayName: string;
  iceState: string;
  dataChannelOpen: boolean;
  media: PeerMediaState;
  stream?: MediaStream;
}

export interface WebRTCMeshOptions {
  client: ElearningPadClient;
  roomSlug: string;
  peerId: string;
  displayName: string;
  iceServers?: RTCIceServer[];
  onPeersChange?: (peers: RemotePeerSnapshot[]) => void;
  onDataMessage?: (fromPeerId: string, payload: unknown) => void;
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

export class WebRTCMeshManager {
  private readonly client: ElearningPadClient;
  private readonly roomSlug: string;
  readonly peerId: string;
  private readonly displayName: string;
  private readonly iceServers: RTCIceServer[];
  private readonly onPeersChange?: (peers: RemotePeerSnapshot[]) => void;
  private readonly onDataMessage?: (fromPeerId: string, payload: unknown) => void;

  private pcs = new Map<string, RTCPeerConnection>();
  private channels = new Map<string, RTCDataChannel>();
  private meta = new Map<string, RemotePeerSnapshot>();
  private localStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private unsubSignal: (() => void) | null = null;
  private joined = false;
  mediaState: PeerMediaState = { audio: false, video: false, screen: false };

  constructor(options: WebRTCMeshOptions) {
    this.client = options.client;
    this.roomSlug = options.roomSlug;
    this.peerId = options.peerId;
    this.displayName = options.displayName;
    this.iceServers = options.iceServers ?? DEFAULT_ICE_SERVERS;
    this.onPeersChange = options.onPeersChange;
    this.onDataMessage = options.onDataMessage;
  }

  static isSupported(): boolean {
    return typeof window !== 'undefined' && typeof RTCPeerConnection !== 'undefined';
  }

  getLocalStream(): MediaStream | null {
    return this.screenStream ?? this.localStream;
  }

  async publishExternalStream(stream: MediaStream, isScreen = false): Promise<void> {
    if (isScreen) {
      this.screenStream = stream;
      this.mediaState = { ...this.mediaState, screen: true };
    } else {
      this.localStream = stream;
      this.mediaState = {
        ...this.mediaState,
        audio: stream.getAudioTracks().length > 0,
        video: stream.getVideoTracks().length > 0,
      };
    }
    if (!this.joined) {
      await this.joinHuddle({ audio: false, video: false });
    }
    for (const pc of this.pcs.values()) {
      for (const track of stream.getTracks()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === track.kind);
        if (sender) {
          await sender.replaceTrack(track);
        } else {
          pc.addTrack(track, stream);
        }
      }
    }
    this.broadcastMediaState();
  }

  async joinHuddle(opts: { audio?: boolean; video?: boolean } = {}): Promise<{ stream: MediaStream | null; warning?: string }> {
    let warning: string | undefined;
    if ((opts.audio || opts.video) && typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: Boolean(opts.audio),
          video: Boolean(opts.video),
        });
        this.mediaState = {
          audio: Boolean(opts.audio),
          video: Boolean(opts.video),
          screen: false,
        };
      } catch {
        warning = 'Camera/microphone permission unavailable — joined in DataChannel & Listen-Only P2P mode.';
        this.mediaState = { audio: false, video: false, screen: false };
      }
    }

    if (!this.unsubSignal) {
      this.unsubSignal = this.client.on('signal:message', (msg) => {
        void this.handleSignal(msg);
      });
    }

    this.joined = true;
    this.client.sendSignal({
      type: 'signal:join',
      roomSlug: this.roomSlug,
      peerId: this.peerId,
      displayName: this.displayName,
      media: this.mediaState,
    });
    this.emitPeers();
    return { stream: this.localStream, warning };
  }

  async startScreenShare(): Promise<MediaStream | null> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      return null;
    }
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
    this.screenStream = stream;
    this.mediaState = { ...this.mediaState, screen: true };
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.onended = () => {
        this.stopScreenShare();
      };
      for (const pc of this.pcs.values()) {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) {
          await sender.replaceTrack(videoTrack);
        } else {
          pc.addTrack(videoTrack, stream);
        }
      }
    }
    this.broadcastMediaState();
    return stream;
  }

  stopScreenShare(): void {
    if (this.screenStream) {
      for (const t of this.screenStream.getTracks()) t.stop();
      this.screenStream = null;
    }
    this.mediaState = { ...this.mediaState, screen: false };
    this.broadcastMediaState();
  }

  toggleAudio(): boolean {
    const next = !this.mediaState.audio;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = next;
      }
    }
    this.mediaState = { ...this.mediaState, audio: next };
    this.broadcastMediaState();
    return next;
  }

  toggleVideo(): boolean {
    const next = !this.mediaState.video;
    if (this.localStream) {
      for (const track of this.localStream.getVideoTracks()) {
        track.enabled = next;
      }
    }
    this.mediaState = { ...this.mediaState, video: next };
    this.broadcastMediaState();
    return next;
  }

  broadcastData(payload: unknown): number {
    const serialized = JSON.stringify(payload);
    let sent = 0;
    for (const ch of this.channels.values()) {
      if (ch.readyState === 'open') {
        ch.send(serialized);
        sent += 1;
      }
    }
    return sent;
  }

  leaveHuddle(): void {
    if (this.joined) {
      this.client.sendSignal({
        type: 'signal:leave',
        roomSlug: this.roomSlug,
        peerId: this.peerId,
      });
    }
    this.joined = false;
    this.stopScreenShare();
    if (this.localStream) {
      for (const t of this.localStream.getTracks()) t.stop();
      this.localStream = null;
    }
    for (const ch of this.channels.values()) ch.close();
    for (const pc of this.pcs.values()) pc.close();
    this.channels.clear();
    this.pcs.clear();
    this.meta.clear();
    this.mediaState = { audio: false, video: false, screen: false };
    if (this.unsubSignal) {
      this.unsubSignal();
      this.unsubSignal = null;
    }
    this.emitPeers();
  }

  private broadcastMediaState(): void {
    if (!this.joined) return;
    this.client.sendSignal({
      type: 'signal:media-state',
      roomSlug: this.roomSlug,
      peerId: this.peerId,
      media: this.mediaState,
    });
    this.emitPeers();
  }

  private async handleSignal(msg: Record<string, unknown>): Promise<void> {
    if (!WebRTCMeshManager.isSupported() || !this.joined) return;
    const type = String(msg.type ?? '');

    if (type === 'signal:peers' && Array.isArray(msg.peers)) {
      for (const peer of msg.peers as Array<{ peerId: string; displayName: string; media: PeerMediaState }>) {
        if (peer.peerId === this.peerId) continue;
        this.ensureMeta(peer.peerId, peer.displayName, peer.media);
        if (!this.pcs.has(peer.peerId)) {
          await this.initiateConnection(peer.peerId, peer.displayName, peer.media);
        }
      }
      this.emitPeers();
      return;
    }

    if (type === 'signal:join') {
      const peerId = String(msg.peerId ?? '');
      if (!peerId || peerId === this.peerId) return;
      const displayName = String(msg.displayName ?? 'Peer');
      const media = (msg.media as PeerMediaState) ?? { audio: false, video: false, screen: false };
      this.ensureMeta(peerId, displayName, media);
      this.emitPeers();
      return;
    }

    if (type === 'signal:leave') {
      this.cleanupPeer(String(msg.peerId ?? ''));
      return;
    }

    if (type === 'signal:media-state') {
      const existing = this.meta.get(String(msg.peerId ?? ''));
      if (existing && msg.media) {
        existing.media = msg.media as PeerMediaState;
        this.emitPeers();
      }
      return;
    }

    if (type === 'signal:offer' && msg.to === this.peerId) {
      const from = String(msg.from ?? '');
      const pc = this.createPeerConnection(from);
      await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.client.sendSignal({
        type: 'signal:answer',
        roomSlug: this.roomSlug,
        from: this.peerId,
        to: from,
        sdp: answer,
      });
      return;
    }

    if (type === 'signal:answer' && msg.to === this.peerId) {
      const pc = this.pcs.get(String(msg.from ?? ''));
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp as RTCSessionDescriptionInit));
      }
      return;
    }

    if (type === 'signal:ice' && msg.to === this.peerId) {
      const pc = this.pcs.get(String(msg.from ?? ''));
      if (pc && msg.candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate as RTCIceCandidateInit));
        } catch {
          // Ignore ICE race conditions
        }
      }
    }
  }

  private ensureMeta(peerId: string, displayName: string, media: PeerMediaState): void {
    if (!this.meta.has(peerId)) {
      this.meta.set(peerId, { peerId, displayName, iceState: 'new', dataChannelOpen: false, media });
    }
  }

  private createPeerConnection(remotePeerId: string): RTCPeerConnection {
    const existing = this.pcs.get(remotePeerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.pcs.set(remotePeerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.client.sendSignal({
          type: 'signal:ice',
          roomSlug: this.roomSlug,
          from: this.peerId,
          to: remotePeerId,
          candidate: e.candidate.toJSON(),
        });
      }
    };

    pc.oniceconnectionstatechange = () => {
      const m = this.meta.get(remotePeerId);
      if (m) {
        m.iceState = pc.iceConnectionState;
        this.emitPeers();
      }
    };

    pc.ontrack = (e) => {
      const m = this.meta.get(remotePeerId);
      if (m && e.streams[0]) {
        m.stream = e.streams[0];
        this.emitPeers();
      }
    };

    pc.ondatachannel = (e) => {
      this.attachDataChannel(remotePeerId, e.channel);
    };

    return pc;
  }

  private async initiateConnection(remotePeerId: string, displayName: string, media: PeerMediaState): Promise<void> {
    this.ensureMeta(remotePeerId, displayName, media);
    const pc = this.createPeerConnection(remotePeerId);
    const dc = pc.createDataChannel('elearningpad-p2p', { ordered: true });
    this.attachDataChannel(remotePeerId, dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.client.sendSignal({
      type: 'signal:offer',
      roomSlug: this.roomSlug,
      from: this.peerId,
      to: remotePeerId,
      sdp: offer,
    });
  }

  private attachDataChannel(remotePeerId: string, dc: RTCDataChannel): void {
    this.channels.set(remotePeerId, dc);
    dc.onopen = () => {
      const m = this.meta.get(remotePeerId);
      if (m) {
        m.dataChannelOpen = true;
        this.emitPeers();
      }
    };
    dc.onclose = () => {
      const m = this.meta.get(remotePeerId);
      if (m) {
        m.dataChannelOpen = false;
        this.emitPeers();
      }
    };
    dc.onmessage = (e) => {
      try {
        this.onDataMessage?.(remotePeerId, JSON.parse(String(e.data)));
      } catch {
        this.onDataMessage?.(remotePeerId, String(e.data));
      }
    };
  }

  private cleanupPeer(peerId: string): void {
    this.channels.get(peerId)?.close();
    this.pcs.get(peerId)?.close();
    this.channels.delete(peerId);
    this.pcs.delete(peerId);
    this.meta.delete(peerId);
    this.emitPeers();
  }

  private emitPeers(): void {
    this.onPeersChange?.(Array.from(this.meta.values()));
  }
}
