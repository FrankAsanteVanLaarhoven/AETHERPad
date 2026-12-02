import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createRoomFromTemplate,
  ROOM_TEMPLATES,
  type InviteRecord,
  type RoomState,
  type RoomTemplateId,
  type UserRole,
} from '@elearningpad/shared';

export class RoomStore {
  private rooms = new Map<string, RoomState>();
  private invites = new Map<string, InviteRecord>();
  private invitesByCode = new Map<string, InviteRecord>();
  private readonly dataDir: string;

  constructor(dataDir: string) {
    this.dataDir = dataDir;
  }

  async init(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    try {
      const files = await fs.readdir(this.dataDir);
      for (const file of files) {
        if (!file.endsWith('.json') || file === 'users.json') continue;
        const raw = await fs.readFile(path.join(this.dataDir, file), 'utf8');
        const parsed = JSON.parse(raw) as RoomState;
        if (parsed && parsed.slug) {
          this.rooms.set(parsed.slug, parsed);
        }
      }
    } catch {
      // Fresh directory
    }

    for (const tpl of ROOM_TEMPLATES) {
      if (!this.rooms.has(tpl.defaultSlug)) {
        const room = createRoomFromTemplate(tpl.defaultSlug, tpl.id);
        this.rooms.set(room.slug, room);
        await this.persist(room);
      }
    }

    this.createInvite('cohort-lab-01', 'collaborator', 'Dr. Elena Vance', 200, 'COHORT-01');
    this.createInvite('cohort-lab-01', 'tutor-reviewer', 'Dr. Elena Vance', 50, 'REVIEW-01');
  }

  listSummaries() {
    return Array.from(this.rooms.values())
      .map((r) => ({
        slug: r.slug,
        title: r.title,
        subtitle: r.subtitle,
        template: r.template,
        updatedAt: r.updatedAt,
        participantCount: r.participants.length,
        lineCount: r.lines.length,
      }))
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  get(slug: string): RoomState | undefined {
    return this.rooms.get(slug);
  }

  async create(input: { slug?: string; title?: string; template: RoomTemplateId }): Promise<RoomState> {
    const cleanSlug = (input.slug || `pad-${crypto.randomBytes(3).toString('hex')}`)
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 64);
    const existing = this.rooms.get(cleanSlug);
    if (existing) return existing;

    const room = createRoomFromTemplate(cleanSlug, input.template, input.title);
    this.rooms.set(cleanSlug, room);
    await this.persist(room);
    return room;
  }

  async save(slug: string, nextState: RoomState): Promise<RoomState> {
    const stamped: RoomState = {
      ...nextState,
      slug,
      updatedAt: new Date().toISOString(),
    };
    this.rooms.set(slug, stamped);
    await this.persist(stamped);
    return stamped;
  }

  createInvite(
    roomSlug: string,
    role: UserRole,
    createdBy: string,
    maxUses = 50,
    customCode?: string
  ): InviteRecord {
    const token = crypto.randomBytes(12).toString('base64url');
    const joinCode = (
      customCode ||
      `${roomSlug.slice(0, 3).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`
    ).toUpperCase();
    const record: InviteRecord = {
      token,
      roomSlug,
      joinCode,
      role,
      createdBy,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7).toISOString(),
      uses: 0,
      maxUses,
    };
    this.invites.set(token, record);
    this.invitesByCode.set(joinCode, record);
    return record;
  }

  resolveInvite(codeOrToken: string): InviteRecord | undefined {
    const direct = this.invites.get(codeOrToken) ?? this.invitesByCode.get(codeOrToken.trim().toUpperCase());
    if (!direct) return undefined;
    if (new Date(direct.expiresAt).getTime() < Date.now()) return undefined;
    if (direct.uses >= direct.maxUses) return undefined;
    direct.uses += 1;
    return direct;
  }

  listInvitesForRoom(roomSlug: string): InviteRecord[] {
    return Array.from(this.invites.values()).filter((i) => i.roomSlug === roomSlug);
  }

  private async persist(room: RoomState): Promise<void> {
    const safeName = room.slug.replace(/[^a-zA-Z0-9_-]/g, '_');
    const target = path.join(this.dataDir, `${safeName}.json`);
    const tmp = `${target}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(room, null, 2), 'utf8');
    await fs.rename(tmp, target);
  }
}
