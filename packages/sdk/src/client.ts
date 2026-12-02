import type {
  AssistantRequest,
  AssistantResponse,
  AttendanceEntry,
  AuthResponse,
  AuthUser,
  GuestLoginRequest,
  InviteRecord,
  LoginRequest,
  Participant,
  PasswordResetConfirmRequest,
  RegisterRequest,
  RoomState,
  RoomTemplateId,
  StickyStatus,
  UserRole,
} from '@elearningpad/shared';

export interface ElearningPadClientOptions {
  serverUrl: string;
  token?: string;
}

export type ClientEventMap = {
  'room:state': RoomState;
  'connection:change': { status: 'connecting' | 'connected' | 'offline' };
  'signal:message': Record<string, unknown>;
  'error': { message: string };
};

type Listener<T> = (payload: T) => void;

export class ElearningPadClient {
  readonly serverUrl: string;
  private token?: string;
  private ws: WebSocket | null = null;
  private listeners = new Map<keyof ClientEventMap, Set<Listener<unknown>>>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private activeRoomSlug: string | null = null;
  private shouldReconnect = false;

  constructor(options: ElearningPadClientOptions) {
    this.serverUrl = options.serverUrl.replace(/\/$/, '');
    this.token = options.token;
  }

  setToken(token?: string): void {
    this.token = token;
  }

  private async parseErrorMessage(res: Response, fallback: string): Promise<string> {
    try {
      const data = (await res.json()) as { message?: string };
      if (data && typeof data.message === 'string' && data.message.trim()) {
        return data.message;
      }
    } catch {
      // Non-JSON error body
    }
    return fallback;
  }

  async login(input: LoginRequest): Promise<AuthResponse> {
    const res = await fetch(`${this.serverUrl}/api/auth/login`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Sign in failed (${res.status})`));
    }
    const data = (await res.json()) as AuthResponse;
    this.token = data.token;
    return data;
  }

  async register(input: RegisterRequest): Promise<AuthResponse> {
    const res = await fetch(`${this.serverUrl}/api/auth/register`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Account creation failed (${res.status})`));
    }
    const data = (await res.json()) as AuthResponse;
    this.token = data.token;
    return data;
  }

  async guestLogin(input: GuestLoginRequest): Promise<AuthResponse & { roomSlug?: string }> {
    const res = await fetch(`${this.serverUrl}/api/auth/guest`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Guest sign in failed (${res.status})`));
    }
    const data = (await res.json()) as AuthResponse & { roomSlug?: string };
    this.token = data.token;
    return data;
  }

  async getSession(): Promise<{ user: AuthUser; issuedAt: string; expiresAt: string }> {
    const res = await fetch(`${this.serverUrl}/api/auth/me`, {
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Session expired (${res.status})`));
    }
    return (await res.json()) as { user: AuthUser; issuedAt: string; expiresAt: string };
  }

  async logout(): Promise<void> {
    try {
      await fetch(`${this.serverUrl}/api/auth/logout`, {
        method: 'POST',
        headers: this.headers(),
        body: JSON.stringify({}),
      });
    } finally {
      this.token = undefined;
    }
  }

  async requestPasswordReset(email: string): Promise<{ ok: boolean; message: string; devResetCode?: string }> {
    const res = await fetch(`${this.serverUrl}/api/auth/recover`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ email }),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Password recovery failed (${res.status})`));
    }
    return (await res.json()) as { ok: boolean; message: string; devResetCode?: string };
  }

  async confirmPasswordReset(input: PasswordResetConfirmRequest): Promise<AuthResponse> {
    const res = await fetch(`${this.serverUrl}/api/auth/reset`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await this.parseErrorMessage(res, `Password reset failed (${res.status})`));
    }
    const data = (await res.json()) as AuthResponse;
    this.token = data.token;
    return data;
  }

  on<K extends keyof ClientEventMap>(event: K, listener: Listener<ClientEventMap[K]>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as Listener<unknown>);
    return () => {
      set?.delete(listener as Listener<unknown>);
    };
  }

  private emit<K extends keyof ClientEventMap>(event: K, payload: ClientEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      fn(payload);
    }
  }

  private headers(): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.token) {
      h['Authorization'] = `Bearer ${this.token}`;
    }
    return h;
  }

  async listRooms(): Promise<Array<Pick<RoomState, 'slug' | 'title' | 'subtitle' | 'template' | 'updatedAt'> & { participantCount: number }>> {
    const res = await fetch(`${this.serverUrl}/api/rooms`, { headers: this.headers() });
    if (!res.ok) throw new Error(`Failed to list rooms (${res.status})`);
    const data = (await res.json()) as { rooms: Array<Pick<RoomState, 'slug' | 'title' | 'subtitle' | 'template' | 'updatedAt'> & { participantCount: number }> };
    return data.rooms;
  }

  async createRoom(input: { slug?: string; title?: string; template: RoomTemplateId }): Promise<RoomState> {
    const res = await fetch(`${this.serverUrl}/api/rooms`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`Failed to create room (${res.status})`);
    const data = (await res.json()) as { room: RoomState };
    return data.room;
  }

  async getRoom(slug: string): Promise<RoomState> {
    const res = await fetch(`${this.serverUrl}/api/rooms/${encodeURIComponent(slug)}`, {
      headers: this.headers(),
    });
    if (!res.ok) throw new Error(`Room not found (${res.status})`);
    const data = (await res.json()) as { room: RoomState };
    return data.room;
  }

  async updateRoom(slug: string, nextState: RoomState): Promise<RoomState> {
    const res = await fetch(`${this.serverUrl}/api/rooms/${encodeURIComponent(slug)}`, {
      method: 'PUT',
      headers: this.headers(),
      body: JSON.stringify({ room: nextState }),
    });
    if (!res.ok) throw new Error(`Failed to sync room (${res.status})`);
    const data = (await res.json()) as { room: RoomState };
    return data.room;
  }

  async createInvite(slug: string, role: UserRole, createdBy: string, maxUses = 50): Promise<InviteRecord> {
    const res = await fetch(`${this.serverUrl}/api/rooms/${encodeURIComponent(slug)}/invites`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ role, createdBy, maxUses }),
    });
    if (!res.ok) throw new Error(`Failed to create invite (${res.status})`);
    const data = (await res.json()) as { invite: InviteRecord };
    return data.invite;
  }

  async resolveJoinCode(code: string): Promise<InviteRecord> {
    const res = await fetch(`${this.serverUrl}/api/invites/resolve/${encodeURIComponent(code)}`, {
      headers: this.headers(),
    });
    if (!res.ok) throw new Error('Join code invalid or expired');
    const data = (await res.json()) as { invite: InviteRecord };
    return data.invite;
  }

  async checkInAttendance(slug: string, entry: Omit<AttendanceEntry, 'id' | 'checkedInAt'>): Promise<RoomState> {
    const res = await fetch(`${this.serverUrl}/api/rooms/${encodeURIComponent(slug)}/attendance`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(entry),
    });
    if (!res.ok) throw new Error(`Attendance check-in failed (${res.status})`);
    const data = (await res.json()) as { room: RoomState };
    return data.room;
  }

  async updateStickyStatus(
    slug: string,
    participant: Pick<Participant, 'id' | 'name' | 'color' | 'role'> & { sticky: StickyStatus; stickyNote?: string }
  ): Promise<RoomState> {
    const res = await fetch(`${this.serverUrl}/api/rooms/${encodeURIComponent(slug)}/sticky`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(participant),
    });
    if (!res.ok) throw new Error(`Sticky update failed (${res.status})`);
    const data = (await res.json()) as { room: RoomState };
    return data.room;
  }

  async runAssistant(request: AssistantRequest & { roomSlug?: string }): Promise<AssistantResponse> {
    const res = await fetch(`${this.serverUrl}/api/assistant/run`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(request),
    });
    if (!res.ok) throw new Error(`Assistant request failed (${res.status})`);
    return (await res.json()) as AssistantResponse;
  }

  async translate(input: { text: string; targetLang: string; sourceLang?: string }): Promise<{ translated: string; targetLang: string; mode: string }> {
    const res = await fetch(`${this.serverUrl}/api/translate`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`Translation failed (${res.status})`);
    return (await res.json()) as { translated: string; targetLang: string; mode: string };
  }

  connectRoom(slug: string, participant?: Partial<Participant>): void {
    this.disconnect();
    this.activeRoomSlug = slug;
    this.shouldReconnect = true;
    this.openSocket(slug, participant);
  }

  private openSocket(slug: string, participant?: Partial<Participant>): void {
    if (typeof WebSocket === 'undefined') return;
    this.emit('connection:change', { status: 'connecting' });
    const wsBase = this.serverUrl.replace(/^http/, 'ws');
    const ws = new WebSocket(`${wsBase}/ws/${encodeURIComponent(slug)}`);
    this.ws = ws;

    ws.onopen = () => {
      this.emit('connection:change', { status: 'connected' });
      if (participant) {
        this.sendRaw({ type: 'presence:join', participant });
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as Record<string, unknown>;
        if (msg.type === 'room:state' && msg.room) {
          this.emit('room:state', msg.room as RoomState);
        } else if (typeof msg.type === 'string' && msg.type.startsWith('signal:')) {
          this.emit('signal:message', msg);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.emit('connection:change', { status: 'offline' });
      if (this.shouldReconnect && this.activeRoomSlug === slug) {
        this.reconnectTimer = setTimeout(() => {
          this.openSocket(slug, participant);
        }, 2500);
      }
    };

    ws.onerror = () => {
      this.emit('error', { message: 'Real-time sync connection interrupted — working offline with auto-reconnect.' });
    };
  }

  pushRoomState(room: RoomState): void {
    this.sendRaw({ type: 'room:update', room });
  }

  sendSignal(signal: Record<string, unknown>): void {
    this.sendRaw(signal);
  }

  private sendRaw(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect(): void {
    this.shouldReconnect = false;
    this.activeRoomSlug = null;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export function createElearningPadClient(options: ElearningPadClientOptions): ElearningPadClient {
  return new ElearningPadClient(options);
}
