import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify from 'fastify';
import cors from '@fastify/cors';
import websocket from '@fastify/websocket';
import {
  ROOM_TEMPLATES,
  SUPPORTED_LANGUAGES,
  translateTextOffline,
  type AssistantRequest,
  type AttendanceEntry,
  type Participant,
  type RoomState,
  type RoomTemplateId,
  type StickyStatus,
  type UserRole,
} from '@elearningpad/shared';
import { RoomStore } from './store.js';
import { AuthStore } from './auth.js';
import { handleAssistantRequest } from './assistant-gateway.js';

interface SocketLike {
  readyState: number;
  send(data: string): void;
}

interface RoomSocketMeta {
  socket: SocketLike;
  peerId?: string;
  displayName?: string;
  media?: { audio: boolean; video: boolean; screen: boolean };
}

export async function createServer(options?: { dataDir?: string }) {
  const app = Fastify({ logger: false });
  await app.register(cors, { origin: true });
  await app.register(websocket);

  const dirname = path.dirname(fileURLToPath(import.meta.url));
  const dataDir = options?.dataDir ?? path.resolve(dirname, '../data');
  const store = new RoomStore(dataDir);
  await store.init();
  const authStore = new AuthStore(dataDir);
  await authStore.init();

  function extractBearerToken(authHeader: string | undefined): string | undefined {
    if (!authHeader) return undefined;
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    return match ? match[1].trim() : undefined;
  }

  const roomSockets = new Map<string, Set<RoomSocketMeta>>();

  function getRoomPeers(slug: string): Set<RoomSocketMeta> {
    let set = roomSockets.get(slug);
    if (!set) {
      set = new Set();
      roomSockets.set(slug, set);
    }
    return set;
  }

  function broadcastToRoom(slug: string, payload: unknown, except?: SocketLike) {
    const peers = roomSockets.get(slug);
    if (!peers) return;
    const raw = JSON.stringify(payload);
    for (const meta of peers) {
      if (meta.socket !== except && meta.socket.readyState === 1) {
        meta.socket.send(raw);
      }
    }
  }

  app.get('/api/health', async () => ({
    status: 'ok',
    service: 'elearningpad-sync-server',
    webrtcSignaling: true,
    authEnabled: true,
    timestamp: new Date().toISOString(),
  }));

  app.post('/api/auth/register', async (req, reply) => {
    const body = (req.body ?? {}) as {
      name?: string;
      email?: string;
      password?: string;
      role?: UserRole;
      institution?: string;
      pronouns?: string;
    };
    const result = await authStore.register({
      name: body.name ?? '',
      email: body.email ?? '',
      password: body.password ?? '',
      role: body.role,
      institution: body.institution,
      pronouns: body.pronouns,
    });
    if (!result.ok) {
      return reply.code(result.status).send({ error: result.error, message: result.message });
    }
    return reply.code(201).send(result.session);
  });

  app.post('/api/auth/login', async (req, reply) => {
    const body = (req.body ?? {}) as { email?: string; password?: string; rememberMe?: boolean };
    const result = authStore.login({
      email: body.email ?? '',
      password: body.password ?? '',
      rememberMe: body.rememberMe,
    });
    if (!result.ok) {
      return reply.code(result.status).send({ error: result.error, message: result.message });
    }
    return reply.code(200).send(result.session);
  });

  app.post('/api/auth/guest', async (req, reply) => {
    const body = (req.body ?? {}) as { name?: string; role?: UserRole; joinCode?: string };
    let resolvedRole = body.role;
    let resolvedRoomSlug: string | undefined;
    if (body.joinCode?.trim()) {
      const invite = store.resolveInvite(body.joinCode.trim());
      if (invite) {
        resolvedRole = invite.role;
        resolvedRoomSlug = invite.roomSlug;
      }
    }
    const result = authStore.guestLogin({
      name: body.name ?? '',
      role: resolvedRole,
      joinCode: body.joinCode,
    });
    if (!result.ok) {
      return reply.code(result.status).send({ error: result.error, message: result.message });
    }
    return reply.code(200).send({
      ...result.session,
      ...(resolvedRoomSlug ? { roomSlug: resolvedRoomSlug } : {}),
    });
  });

  app.get('/api/auth/me', async (req, reply) => {
    const token = extractBearerToken(req.headers.authorization);
    const session = authStore.validateToken(token);
    if (!session) {
      return reply.code(401).send({
        error: 'SESSION_EXPIRED',
        message: 'Your session has expired or been signed out. Please sign in again.',
      });
    }
    return {
      user: session.user,
      issuedAt: session.issuedAt,
      expiresAt: session.expiresAt,
    };
  });

  app.post('/api/auth/logout', async (req) => {
    const token = extractBearerToken(req.headers.authorization);
    authStore.revokeToken(token);
    return { ok: true };
  });

  app.post('/api/auth/recover', async (req, reply) => {
    const body = (req.body ?? {}) as { email?: string };
    const result = authStore.requestPasswordReset(body.email ?? '');
    if (!result.ok) {
      return reply.code(result.status).send({ error: result.error, message: result.message });
    }
    return { ok: true, message: result.message, ...(result.devResetCode ? { devResetCode: result.devResetCode } : {}) };
  });

  app.post('/api/auth/reset', async (req, reply) => {
    const body = (req.body ?? {}) as { email?: string; resetCode?: string; newPassword?: string };
    const result = await authStore.confirmPasswordReset({
      email: body.email ?? '',
      resetCode: body.resetCode ?? '',
      newPassword: body.newPassword ?? '',
    });
    if (!result.ok) {
      return reply.code(result.status).send({ error: result.error, message: result.message });
    }
    return reply.code(200).send(result.session);
  });

  app.get('/api/templates', async () => ({ templates: ROOM_TEMPLATES }));

  app.get('/api/languages', async () => ({ languages: SUPPORTED_LANGUAGES }));

  app.post('/api/translate', async (req, reply) => {
    const body = (req.body ?? {}) as { text?: string; targetLang?: string; sourceLang?: string };
    const text = (body.text ?? '').trim();
    const targetLang = (body.targetLang ?? 'en').trim();
    const sourceLang = (body.sourceLang ?? 'en').trim();

    if (!text) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Text is required for translation.' });
    }
    if (targetLang === sourceLang) {
      return { translated: text, targetLang, mode: 'passthrough' };
    }

    // Attempt live translation endpoint when reachable, with fast fallback to offline 30-language engine
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const libreUrl = process.env.LIBRETRANSLATE_URL?.trim();
      if (libreUrl) {
        const resp = await fetch(`${libreUrl.replace(/\/$/, '')}/translate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ q: text.slice(0, 1800), source: sourceLang, target: targetLang }),
        });
        clearTimeout(timeout);
        if (resp.ok) {
          const json = (await resp.json()) as { translatedText?: string };
          if (json.translatedText) {
            return { translated: json.translatedText, targetLang, mode: 'live' };
          }
        }
      } else {
        const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${encodeURIComponent(sourceLang)}|${encodeURIComponent(targetLang)}`;
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);
        if (resp.ok) {
          const json = (await resp.json()) as { responseData?: { translatedText?: string }; responseStatus?: number };
          if (json.responseStatus === 200 && json.responseData?.translatedText) {
            return { translated: json.responseData.translatedText, targetLang, mode: 'live' };
          }
        }
      }
    } catch {
      // Fall back cleanly offline
    }

    const offline = translateTextOffline(text, targetLang);
    return { translated: offline.translated, targetLang, mode: offline.mode };
  });

  app.get('/api/rooms', async () => ({ rooms: store.listSummaries() }));

  app.post('/api/rooms', async (req, reply) => {
    const body = (req.body ?? {}) as { slug?: string; title?: string; template?: RoomTemplateId };
    const template: RoomTemplateId = body.template ?? 'workshop-studio';
    const room = await store.create({ slug: body.slug, title: body.title, template });
    return reply.code(201).send({ room });
  });

  app.get('/api/rooms/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const room = store.get(slug);
    if (!room) {
      return reply.code(404).send({
        error: 'ROOM_NOT_FOUND',
        message: `Workspace "${slug}" does not exist yet. Create it from a template or check your join link.`,
      });
    }
    return { room };
  });

  app.put('/api/rooms/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const body = (req.body ?? {}) as { room?: RoomState };
    if (!body.room) {
      return reply.code(400).send({ error: 'INVALID_BODY', message: 'Missing room state payload.' });
    }
    const saved = await store.save(slug, body.room);
    broadcastToRoom(slug, { type: 'room:state', room: saved });
    return { room: saved };
  });

  app.post('/api/rooms/:slug/attendance', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const room = store.get(slug);
    if (!room) return reply.code(404).send({ error: 'ROOM_NOT_FOUND', message: 'Room not found.' });
    const entry = (req.body ?? {}) as Omit<AttendanceEntry, 'id' | 'checkedInAt'>;
    if (!entry.name?.trim()) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Participant name is required.' });
    }
    const next: RoomState = {
      ...room,
      attendance: [
        ...room.attendance,
        {
          id: `att-${Date.now()}`,
          name: entry.name.trim(),
          pronouns: entry.pronouns?.trim() || '',
          institution: entry.institution?.trim() || '',
          role: entry.role?.trim() || 'Learner',
          contact: entry.contact?.trim() || '',
          color: entry.color || '#0284c7',
          checkedInAt: new Date().toISOString(),
        },
      ],
    };
    const saved = await store.save(slug, next);
    broadcastToRoom(slug, { type: 'room:state', room: saved });
    return { room: saved };
  });

  app.post('/api/rooms/:slug/sticky', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const room = store.get(slug);
    if (!room) return reply.code(404).send({ error: 'ROOM_NOT_FOUND', message: 'Room not found.' });
    const body = (req.body ?? {}) as {
      id: string;
      name: string;
      color: string;
      role: UserRole;
      sticky: StickyStatus;
      stickyNote?: string;
    };
    const exists = room.participants.some((p) => p.id === body.id);
    const participants: Participant[] = exists
      ? room.participants.map((p) =>
          p.id === body.id ? { ...p, sticky: body.sticky, stickyNote: body.stickyNote, online: true } : p
        )
      : [
          ...room.participants,
          {
            id: body.id || `p-${Date.now()}`,
            name: body.name || 'Guest',
            role: body.role || 'collaborator',
            color: body.color || '#059669',
            sticky: body.sticky || 'green',
            stickyNote: body.stickyNote,
            online: true,
            joinedAt: new Date().toISOString(),
          },
        ];
    const saved = await store.save(slug, { ...room, participants });
    broadcastToRoom(slug, { type: 'room:state', room: saved });
    return { room: saved };
  });

  app.post('/api/rooms/:slug/invites', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const room = store.get(slug);
    if (!room) return reply.code(404).send({ error: 'ROOM_NOT_FOUND', message: 'Room not found.' });
    const body = (req.body ?? {}) as { role?: UserRole; createdBy?: string; maxUses?: number };
    const invite = store.createInvite(slug, body.role ?? 'collaborator', body.createdBy ?? 'Host', body.maxUses ?? 50);
    return reply.code(201).send({ invite });
  });

  app.get('/api/rooms/:slug/invites', async (req) => {
    const { slug } = req.params as { slug: string };
    return { invites: store.listInvitesForRoom(slug) };
  });

  app.get('/api/invites/resolve/:code', async (req, reply) => {
    const { code } = req.params as { code: string };
    const invite = store.resolveInvite(code);
    if (!invite) {
      return reply.code(404).send({
        error: 'INVITE_INVALID',
        message: 'That join code or invite token is invalid or has expired. Ask your instructor for a fresh invite.',
      });
    }
    return { invite };
  });

  app.get('/api/rooms/:slug/export', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const { format = 'markdown' } = req.query as { format?: string };
    const room = store.get(slug);
    if (!room) return reply.code(404).send({ error: 'ROOM_NOT_FOUND', message: 'Room not found.' });

    if (format === 'ipynb') {
      const nb = {
        nbformat: 4,
        nbformat_minor: 5,
        metadata: {
          kernelspec: { display_name: 'Python 3 (WASM)', language: 'python', name: 'python3' },
          elearningpad_room: room.slug,
        },
        cells: room.notebookCells.map((cell) => ({
          cell_type: cell.type === 'markdown' ? 'markdown' : 'code',
          metadata: { cell_runtime: cell.type, title: cell.title },
          source: cell.code.split('\n').map((l, i, arr) => (i < arr.length - 1 ? `${l}\n` : l)),
          outputs: cell.lastOutput
            ? [{ output_type: 'stream', name: 'stdout', text: [cell.lastOutput] }]
            : [],
          execution_count: null,
        })),
      };
      reply.header('Content-Type', 'application/x-ipynb+json');
      reply.header('Content-Disposition', `attachment; filename="${room.slug}.ipynb"`);
      return nb;
    }

    const mdLines = [
      `# ${room.title}`,
      `> ${room.subtitle}`,
      '',
      '## Attendance Roster',
      ...room.attendance.map((a) => `- **${a.name}** (${a.pronouns || 'n/a'}) — ${a.institution} [${a.role}]`),
      '',
      '## Collaborative Pad',
      ...room.lines.map((l) => `[L${l.lineNumber}] (${l.authorName}) ${l.text}`),
      '',
      '## Exercise Responses & Tutor Reviews',
      ...room.exercises.flatMap((ex) => [
        `### ${ex.title}`,
        ...ex.responses.map(
          (r) => `- **${r.authorName}** [${r.reviewStatus ?? 'pending'}]: ${r.content}${r.reviewNote ? ` (Review: ${r.reviewNote})` : ''}`
        ),
      ]),
    ];
    reply.header('Content-Type', 'text/markdown; charset=utf-8');
    reply.header('Content-Disposition', `attachment; filename="${room.slug}.md"`);
    return mdLines.join('\n');
  });

  app.post('/api/assistant/run', async (req) => {
    const body = (req.body ?? {}) as AssistantRequest & { roomSlug?: string };
    const room = body.roomSlug ? store.get(body.roomSlug) : undefined;
    return handleAssistantRequest(body, Boolean(room?.localOnlyAssistant));
  });

  // External Connectors Relay (Slack, Microsoft Teams, Discord, Custom Webhooks)
  app.post('/api/connectors/webhook', async (req, reply) => {
    const body = (req.body ?? {}) as { target?: 'slack' | 'teams' | 'custom'; webhookUrl?: string; title?: string; message?: string };
    const url = (body.webhookUrl ?? '').trim();
    if (!url || !/^https:\/\/.+/i.test(url)) {
      return reply.code(400).send({ error: 'INVALID_WEBHOOK', message: 'Provide a valid HTTPS webhook URL.' });
    }
    const payload =
      body.target === 'teams'
        ? {
            '@type': 'MessageCard',
            '@context': 'http://schema.org/extensions',
            summary: body.title || 'AETHERPad Share',
            themeColor: '4F46E5',
            title: body.title || 'AETHERPad Workspace Update',
            text: body.message || '',
          }
        : {
            text: `*${body.title || 'AETHERPad Share'}*\n${body.message || ''}`,
          };

    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) {
        return reply.code(502).send({ error: 'UPSTREAM_ERROR', message: `Webhook returned HTTP ${resp.status}.` });
      }
      return { ok: true, status: resp.status, deliveredAt: new Date().toISOString() };
    } catch {
      return reply.code(502).send({ error: 'NETWORK_ERROR', message: 'Could not reach the webhook endpoint from this server.' });
    }
  });

  // Notion Page Push Relay
  app.post('/api/connectors/notion', async (req, reply) => {
    const body = (req.body ?? {}) as { token?: string; parentPageId?: string; title?: string; content?: string };
    if (!body.token?.trim() || !body.parentPageId?.trim()) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: 'Notion integration token and Parent Page ID are required.' });
    }
    try {
      const paragraphs = (body.content || '')
        .split('\n')
        .filter(Boolean)
        .slice(0, 40)
        .map((line) => ({
          object: 'block',
          type: 'paragraph',
          paragraph: { rich_text: [{ type: 'text', text: { content: line.slice(0, 1900) } }] },
        }));
      const resp = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${body.token.trim()}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify({
          parent: { page_id: body.parentPageId.trim() },
          properties: {
            title: { title: [{ text: { content: body.title || 'AETHERPad Export' } }] },
          },
          children: paragraphs,
        }),
      });
      if (!resp.ok) {
        return reply.code(502).send({ error: 'NOTION_ERROR', message: `Notion API returned HTTP ${resp.status}. Check token permissions and Page ID.` });
      }
      const data = (await resp.json()) as { id?: string; url?: string };
      return { ok: true, pageId: data.id, url: data.url };
    } catch {
      return reply.code(502).send({ error: 'NETWORK_ERROR', message: 'Could not reach Notion API from this server.' });
    }
  });

  app.get('/ws/:slug', { websocket: true }, (socket, req) => {
    const { slug } = req.params as { slug: string };
    const peers = getRoomPeers(slug);
    const meta: RoomSocketMeta = { socket };
    peers.add(meta);

    const existing = store.get(slug);
    if (existing) {
      socket.send(JSON.stringify({ type: 'room:state', room: existing }));
    }

    socket.on('message', async (raw: unknown) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = String(msg.type ?? '');

        if (type === 'room:update' && msg.room) {
          const saved = await store.save(slug, msg.room as RoomState);
          broadcastToRoom(slug, { type: 'room:state', room: saved }, socket);
          return;
        }

        if (type === 'presence:join' && msg.participant) {
          const room = store.get(slug);
          if (room) {
            const p = msg.participant as Partial<Participant>;
            const id = p.id || `p-${Date.now()}`;
            const exists = room.participants.some((x) => x.id === id);
            const participants = exists
              ? room.participants.map((x) => (x.id === id ? { ...x, ...p, online: true } : x))
              : [
                  ...room.participants,
                  {
                    id,
                    name: p.name || 'Guest',
                    pronouns: p.pronouns || '',
                    institution: p.institution || '',
                    role: p.role || 'collaborator',
                    color: p.color || '#0284c7',
                    sticky: p.sticky || 'green',
                    online: true,
                    joinedAt: new Date().toISOString(),
                  },
                ];
            const saved = await store.save(slug, { ...room, participants });
            broadcastToRoom(slug, { type: 'room:state', room: saved });
          }
          return;
        }

        if (type === 'signal:join') {
          meta.peerId = String(msg.peerId ?? '');
          meta.displayName = String(msg.displayName ?? 'Peer');
          meta.media = (msg.media as { audio: boolean; video: boolean; screen: boolean }) ?? {
            audio: false,
            video: false,
            screen: false,
          };
          const activePeers = Array.from(peers)
            .filter((p) => p.peerId && p.peerId !== meta.peerId)
            .map((p) => ({
              peerId: p.peerId!,
              displayName: p.displayName ?? 'Peer',
              media: p.media ?? { audio: false, video: false, screen: false },
            }));
          socket.send(JSON.stringify({ type: 'signal:peers', roomSlug: slug, peers: activePeers }));
          broadcastToRoom(slug, msg, socket);
          return;
        }

        if (type === 'signal:media-state') {
          if (msg.media) {
            meta.media = msg.media as { audio: boolean; video: boolean; screen: boolean };
          }
          broadcastToRoom(slug, msg, socket);
          return;
        }

        if (type === 'signal:offer' || type === 'signal:answer' || type === 'signal:ice') {
          const targetPeerId = String(msg.to ?? '');
          for (const p of peers) {
            if (p.peerId === targetPeerId && p.socket.readyState === 1) {
              p.socket.send(JSON.stringify(msg));
            }
          }
          return;
        }

        if (type === 'signal:leave') {
          meta.peerId = undefined;
          broadcastToRoom(slug, msg, socket);
        }
      } catch {
        // Ignore invalid WS messages
      }
    });

    socket.on('close', () => {
      if (meta.peerId) {
        broadcastToRoom(slug, { type: 'signal:leave', roomSlug: slug, peerId: meta.peerId }, socket);
      }
      peers.delete(meta);
    });
  });

  const webDistDir = path.resolve(dirname, '../../web/dist');
  const mimeTypes: Record<string, string> = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.ico': 'image/x-icon',
  };

  app.setNotFoundHandler(async (req, reply) => {
    const urlPath = req.url.split('?')[0];
    if (urlPath.startsWith('/api/') || urlPath.startsWith('/ws/')) {
      return reply.code(404).send({ error: 'NOT_FOUND', message: `Endpoint ${urlPath} not found.` });
    }

    const safeRel = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '').replace(/^[/\\]+/, '');
    if (safeRel && safeRel !== '.' && path.extname(safeRel)) {
      const assetPath = path.join(webDistDir, safeRel);
      if (assetPath.startsWith(webDistDir)) {
        try {
          const data = await fs.readFile(assetPath);
          const ext = path.extname(assetPath).toLowerCase();
          reply.header('Content-Type', mimeTypes[ext] ?? 'application/octet-stream');
          return reply.code(200).send(data);
        } catch {
          // Fall through to 404 HTML
        }
      }
    }

    const isKnownRoute = urlPath === '/' || urlPath === '/login' || urlPath === '/sdk' || /^\/room\/[^/]+$/.test(urlPath);
    try {
      const indexHtml = await fs.readFile(path.join(webDistDir, 'index.html'), 'utf8');
      reply.header('Content-Type', 'text/html; charset=utf-8');
      return reply.code(isKnownRoute ? 200 : 404).send(indexHtml);
    } catch {
      return reply.code(404).send({ error: 'NOT_FOUND', message: 'Web build not found. Run pnpm build first.' });
    }
  });

  return app;
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isDirectRun) {
  const port = Number(process.env.PORT ?? 4100);
  const host = process.env.HOST ?? '127.0.0.1';
  const app = await createServer();
  await app.listen({ port, host });
  process.stdout.write(`E-learningPad Sync & WebRTC Signaling Server listening on http://${host}:${port}\n`);
}
