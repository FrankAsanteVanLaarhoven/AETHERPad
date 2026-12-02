import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import { createServer } from '../dist/index.js';

test('server health, templates, room creation, tutor-reviewer invites, 404, and assistant work end-to-end', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'elearningpad-test-'));
  const app = await createServer({ dataDir: tmpDir });

  try {
    const health = await app.inject({ method: 'GET', url: '/api/health' });
    assert.equal(health.statusCode, 200);
    assert.equal(health.json().webrtcSignaling, true);

    const rooms = await app.inject({ method: 'GET', url: '/api/rooms' });
    assert.equal(rooms.statusCode, 200);
    assert.ok(rooms.json().rooms.some((r: { slug: string }) => r.slug === 'cohort-lab-01'));

    const missing = await app.inject({ method: 'GET', url: '/api/rooms/does-not-exist' });
    assert.equal(missing.statusCode, 404);

    const loginDoc = await app.inject({ method: 'GET', url: '/login' });
    assert.equal(loginDoc.statusCode, 200);

    const unknownDoc = await app.inject({ method: 'GET', url: '/unknown-route-check' });
    assert.equal(unknownDoc.statusCode, 404);

    const inviteRes = await app.inject({ method: 'GET', url: '/api/invites/resolve/COHORT-01' });
    assert.equal(inviteRes.statusCode, 200);
    assert.equal(inviteRes.json().invite.roomSlug, 'cohort-lab-01');

    const reviewerInvite = await app.inject({ method: 'GET', url: '/api/invites/resolve/REVIEW-01' });
    assert.equal(reviewerInvite.statusCode, 200);
    assert.equal(reviewerInvite.json().invite.role, 'tutor-reviewer');

    const assistRes = await app.inject({
      method: 'POST',
      url: '/api/assistant/run',
      payload: {
        provider: 'local',
        action: 'socratic-debug',
        prompt: 'NameError: name "nam" is not defined',
      },
    });
    assert.equal(assistRes.statusCode, 200);
    assert.equal(assistRes.json().mode, 'local-offline');
    assert.ok(assistRes.json().bullets.length >= 2);

    const langRes = await app.inject({ method: 'GET', url: '/api/languages' });
    assert.equal(langRes.statusCode, 200);
    assert.equal(langRes.json().languages.length, 30);

    const trRes = await app.inject({
      method: 'POST',
      url: '/api/translate',
      payload: {
        text: 'Welcome to the workshop. Ready to run code.',
        targetLang: 'es',
        sourceLang: 'en',
      },
    });
    assert.equal(trRes.statusCode, 200);
    assert.equal(trRes.json().targetLang, 'es');
    assert.ok(typeof trRes.json().translated === 'string' && trRes.json().translated.length > 0);
  } finally {
    await app.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});

test('authentication flow: demo login, register, duplicate check, session verification, logout revocation, guest pass, and password reset', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'elearningpad-auth-test-'));
  const app = await createServer({ dataDir: tmpDir });

  try {
    // Seeded demo account login succeeds
    const demoLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'elena.vance@aetherpad.org', password: 'AetherHost!2026', rememberMe: true },
    });
    assert.equal(demoLogin.statusCode, 200);
    assert.equal(demoLogin.json().user.role, 'host');
    assert.ok(typeof demoLogin.json().token === 'string' && demoLogin.json().token.startsWith('ap_'));

    // Invalid password returns 401
    const badLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'elena.vance@aetherpad.org', password: 'WrongPassword!1' },
    });
    assert.equal(badLogin.statusCode, 401);

    // Register new account
    const reg = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Sora Takahashi',
        email: 'sora@aetherpad.org',
        password: 'StrongPass!2026',
        role: 'tutor-reviewer',
        institution: 'Tokyo Systems Lab',
      },
    });
    assert.equal(reg.statusCode, 201);
    const token = reg.json().token as string;
    assert.equal(reg.json().user.name, 'Sora Takahashi');
    assert.equal(reg.json().user.role, 'tutor-reviewer');

    // Duplicate email rejected with 409
    const dup = await app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Sora Clone',
        email: 'sora@aetherpad.org',
        password: 'StrongPass!2026',
      },
    });
    assert.equal(dup.statusCode, 409);

    // /api/auth/me validates active Bearer token
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(me.statusCode, 200);
    assert.equal(me.json().user.email, 'sora@aetherpad.org');

    // Logout revokes token so subsequent /api/auth/me returns 401
    const logout = await app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(logout.statusCode, 200);

    const meAfterLogout = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(meAfterLogout.statusCode, 401);

    // Guest pass with join code resolves invite room & role
    const guest = await app.inject({
      method: 'POST',
      url: '/api/auth/guest',
      payload: { name: 'Visitor Ada', joinCode: 'REVIEW-01' },
    });
    assert.equal(guest.statusCode, 200);
    assert.equal(guest.json().user.isGuest, true);
    assert.equal(guest.json().user.role, 'tutor-reviewer');
    assert.equal(guest.json().roomSlug, 'cohort-lab-01');

    // Password recovery & reset
    const recover = await app.inject({
      method: 'POST',
      url: '/api/auth/recover',
      payload: { email: 'sora@aetherpad.org' },
    });
    assert.equal(recover.statusCode, 200);
    const resetCode = recover.json().devResetCode as string;
    assert.ok(/^\d{6}$/.test(resetCode));

    const reset = await app.inject({
      method: 'POST',
      url: '/api/auth/reset',
      payload: { email: 'sora@aetherpad.org', resetCode, newPassword: 'NewStrongPass!2026' },
    });
    assert.equal(reset.statusCode, 200);
    assert.ok(reset.json().token);

    const newLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'sora@aetherpad.org', password: 'NewStrongPass!2026' },
    });
    assert.equal(newLogin.statusCode, 200);
  } finally {
    await app.close();
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
