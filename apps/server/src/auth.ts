import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  AUTHOR_PALETTE,
  generateAvatarDataUri,
  type AuthResponse,
  type AuthUser,
  type GuestLoginRequest,
  type LoginRequest,
  type RegisterRequest,
  type UserRole,
} from '@elearningpad/shared';

interface StoredAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  pronouns?: string;
  institution?: string;
  color: string;
  avatarUrl: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionRecord {
  token: string;
  user: AuthUser;
  issuedAt: string;
  expiresAt: string;
}

interface ResetRecord {
  email: string;
  code: string;
  expiresAt: number;
}

const VALID_ROLES = new Set<UserRole>([
  'host',
  'ta',
  'tutor-reviewer',
  'collaborator',
  'reviewer',
  'observer',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_RE = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\W_]).{8,128}$/;

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function toPublicUser(account: StoredAccount): AuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    pronouns: account.pronouns,
    institution: account.institution,
    color: account.color,
    avatarUrl: account.avatarUrl,
    createdAt: account.createdAt,
  };
}

export class AuthStore {
  private accountsByEmail = new Map<string, StoredAccount>();
  private sessions = new Map<string, SessionRecord>();
  private resetCodes = new Map<string, ResetRecord>();
  private readonly usersFile: string;

  constructor(dataDir: string) {
    this.usersFile = path.join(dataDir, 'users.json');
  }

  async init(): Promise<void> {
    await fs.mkdir(path.dirname(this.usersFile), { recursive: true });
    try {
      const raw = await fs.readFile(this.usersFile, 'utf8');
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed)) {
        for (const acc of parsed) {
          if (acc && acc.email && acc.passwordHash && acc.passwordSalt) {
            this.accountsByEmail.set(acc.email.toLowerCase(), acc);
          }
        }
      }
    } catch {
      // Fresh users file
    }

    const demoAccounts: Array<{
      id: string;
      name: string;
      email: string;
      password: string;
      role: UserRole;
      pronouns: string;
      institution: string;
      colorIdx: number;
    }> = [
      {
        id: 'u-elena-host',
        name: 'Dr. Elena Vance',
        email: 'elena.vance@aetherpad.org',
        password: 'AetherHost!2026',
        role: 'host',
        pronouns: 'she/her',
        institution: 'AETHERPad Academy',
        colorIdx: 0,
      },
      {
        id: 'u-marcus-tutor',
        name: 'Marcus Chen',
        email: 'marcus.chen@aetherpad.org',
        password: 'AetherTutor!2026',
        role: 'tutor-reviewer',
        pronouns: 'he/him',
        institution: 'Systems Review Guild',
        colorIdx: 6,
      },
      {
        id: 'u-alex-learner',
        name: 'Alex Rivera',
        email: 'alex.rivera@aetherpad.org',
        password: 'AetherLearn!2026',
        role: 'collaborator',
        pronouns: 'they/them',
        institution: 'AETHERPad Studio',
        colorIdx: 1,
      },
    ];

    let seeded = false;
    for (const demo of demoAccounts) {
      const emailKey = demo.email.toLowerCase();
      if (!this.accountsByEmail.has(emailKey)) {
        const salt = crypto.randomBytes(16).toString('hex');
        const color = AUTHOR_PALETTE[demo.colorIdx % AUTHOR_PALETTE.length];
        this.accountsByEmail.set(emailKey, {
          id: demo.id,
          name: demo.name,
          email: emailKey,
          role: demo.role,
          pronouns: demo.pronouns,
          institution: demo.institution,
          color,
          avatarUrl: generateAvatarDataUri(demo.name, color, demo.colorIdx),
          passwordSalt: salt,
          passwordHash: hashPassword(demo.password, salt),
          createdAt: new Date().toISOString(),
        });
        seeded = true;
      }
    }

    if (seeded) {
      await this.persist();
    }
  }

  async register(input: RegisterRequest): Promise<{ ok: true; session: AuthResponse } | { ok: false; status: number; error: string; message: string }> {
    const name = (input.name ?? '').trim();
    const email = (input.email ?? '').trim().toLowerCase();
    const password = input.password ?? '';
    const role: UserRole = input.role && VALID_ROLES.has(input.role) ? input.role : 'collaborator';

    if (name.length < 2 || name.length > 80) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Enter your full name (2 to 80 characters).',
      };
    }

    if (!EMAIL_RE.test(email)) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Enter a valid email address in the format you@example.com.',
      };
    }

    if (!PASSWORD_RE.test(password)) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol.',
      };
    }

    if (this.accountsByEmail.has(email)) {
      return {
        ok: false,
        status: 409,
        error: 'EMAIL_EXISTS',
        message: 'An account with that email already exists. Sign in instead or reset your password.',
      };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const colorIdx = this.accountsByEmail.size % AUTHOR_PALETTE.length;
    const color = AUTHOR_PALETTE[colorIdx];
    const account: StoredAccount = {
      id: `u-${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      role,
      pronouns: input.pronouns?.trim().slice(0, 32) || '',
      institution: input.institution?.trim().slice(0, 80) || 'AETHERPad Studio',
      color,
      avatarUrl: generateAvatarDataUri(name, color, colorIdx),
      passwordSalt: salt,
      passwordHash: hashPassword(password, salt),
      createdAt: new Date().toISOString(),
    };

    this.accountsByEmail.set(email, account);
    await this.persist();

    const session = this.issueSession(toPublicUser(account), true);
    return { ok: true, session };
  }

  login(input: LoginRequest): { ok: true; session: AuthResponse } | { ok: false; status: number; error: string; message: string } {
    const email = (input.email ?? '').trim().toLowerCase();
    const password = input.password ?? '';

    if (!EMAIL_RE.test(email) || !password) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Enter both your email address and password to sign in.',
      };
    }

    const account = this.accountsByEmail.get(email);
    if (!account || !verifyPassword(password, account.passwordSalt, account.passwordHash)) {
      return {
        ok: false,
        status: 401,
        error: 'INVALID_CREDENTIALS',
        message: 'Email or password did not match. Check your spelling or use Forgot password.',
      };
    }

    const session = this.issueSession(toPublicUser(account), Boolean(input.rememberMe));
    return { ok: true, session };
  }

  guestLogin(input: GuestLoginRequest): { ok: true; session: AuthResponse } | { ok: false; status: number; error: string; message: string } {
    const name = (input.name ?? '').trim();
    if (name.length < 2 || name.length > 60) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Enter a display name (2 to 60 characters) to continue as a guest.',
      };
    }

    const requestedRole = input.role && VALID_ROLES.has(input.role) ? input.role : 'collaborator';
    const guestRole: UserRole = requestedRole === 'host' ? 'collaborator' : requestedRole;
    const colorIdx = crypto.randomInt(0, AUTHOR_PALETTE.length);
    const color = AUTHOR_PALETTE[colorIdx];
    const guestId = `guest-${crypto.randomBytes(5).toString('hex')}`;
    const user: AuthUser = {
      id: guestId,
      name,
      email: `${guestId}@guest.aetherpad.local`,
      role: guestRole,
      institution: 'Guest Session',
      color,
      avatarUrl: generateAvatarDataUri(name, color, colorIdx),
      isGuest: true,
      createdAt: new Date().toISOString(),
    };

    const session = this.issueSession(user, false);
    return { ok: true, session };
  }

  validateToken(token: string | undefined): SessionRecord | undefined {
    if (!token) return undefined;
    const record = this.sessions.get(token);
    if (!record) return undefined;
    if (new Date(record.expiresAt).getTime() <= Date.now()) {
      this.sessions.delete(token);
      return undefined;
    }
    return record;
  }

  revokeToken(token: string | undefined): boolean {
    if (!token) return false;
    return this.sessions.delete(token);
  }

  requestPasswordReset(emailInput: string): { ok: true; message: string; devResetCode?: string } | { ok: false; status: number; error: string; message: string } {
    const email = (emailInput ?? '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'Enter a valid email address in the format you@example.com.',
      };
    }

    const genericMessage =
      'If an account matches that email, a one-time recovery code has been prepared for this workspace.';
    const account = this.accountsByEmail.get(email);
    if (!account) {
      return { ok: true, message: genericMessage };
    }

    const code = String(crypto.randomInt(100000, 999999));
    this.resetCodes.set(email, {
      email,
      code,
      expiresAt: Date.now() + 1000 * 60 * 15,
    });

    const exposeLocalCode = process.env.NODE_ENV !== 'production';
    return {
      ok: true,
      message: genericMessage,
      ...(exposeLocalCode ? { devResetCode: code } : {}),
    };
  }

  async confirmPasswordReset(input: {
    email: string;
    resetCode: string;
    newPassword: string;
  }): Promise<{ ok: true; session: AuthResponse } | { ok: false; status: number; error: string; message: string }> {
    const email = (input.email ?? '').trim().toLowerCase();
    const code = (input.resetCode ?? '').trim();
    const newPassword = input.newPassword ?? '';

    const record = this.resetCodes.get(email);
    if (!record || record.code !== code || record.expiresAt < Date.now()) {
      return {
        ok: false,
        status: 400,
        error: 'INVALID_RESET_CODE',
        message: 'That recovery code is invalid or expired. Request a fresh recovery code.',
      };
    }

    if (!PASSWORD_RE.test(newPassword)) {
      return {
        ok: false,
        status: 400,
        error: 'VALIDATION_ERROR',
        message: 'New password must be at least 8 characters and include uppercase, lowercase, a number, and a symbol.',
      };
    }

    const account = this.accountsByEmail.get(email);
    if (!account) {
      return {
        ok: false,
        status: 404,
        error: 'ACCOUNT_NOT_FOUND',
        message: 'Account could not be found. Create a new account instead.',
      };
    }

    const salt = crypto.randomBytes(16).toString('hex');
    account.passwordSalt = salt;
    account.passwordHash = hashPassword(newPassword, salt);
    this.resetCodes.delete(email);
    // Revoke any existing sessions for this user on password reset
    for (const [token, sess] of this.sessions.entries()) {
      if (sess.user.id === account.id) {
        this.sessions.delete(token);
      }
    }
    await this.persist();

    const session = this.issueSession(toPublicUser(account), true);
    return { ok: true, session };
  }

  private issueSession(user: AuthUser, rememberMe: boolean): AuthResponse {
    const token = `ap_${crypto.randomBytes(32).toString('base64url')}`;
    const issuedAt = new Date().toISOString();
    const ttlMs = rememberMe ? 1000 * 60 * 60 * 24 * 14 : 1000 * 60 * 60 * 12;
    const expiresAt = new Date(Date.now() + ttlMs).toISOString();
    const record: SessionRecord = { token, user, issuedAt, expiresAt };
    this.sessions.set(token, record);
    return record;
  }

  private async persist(): Promise<void> {
    const list = Array.from(this.accountsByEmail.values());
    const tmp = `${this.usersFile}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(list, null, 2), 'utf8');
    await fs.rename(tmp, this.usersFile);
  }
}
