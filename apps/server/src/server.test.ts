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
