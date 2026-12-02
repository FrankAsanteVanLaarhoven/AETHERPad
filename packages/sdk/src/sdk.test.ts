import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmbedUrl, ElearningPadPluginRegistry } from '../dist/index.js';

test('buildEmbedUrl encodes room, mode, role, webrtc, and line hash', () => {
  const url = buildEmbedUrl({
    appUrl: 'http://localhost:5173',
    roomSlug: 'cohort-lab-01',
    mode: 'ide',
    role: 'tutor-reviewer',
    lineNumber: 6,
    webrtc: true,
    theme: 'dark',
  });
  assert.equal(
    url,
    'http://localhost:5173/room/cohort-lab-01?embed=1&mode=ide&role=tutor-reviewer&webrtc=1&theme=dark#L6'
  );
});

test('ElearningPadPluginRegistry registers and runs custom DevOps commands', () => {
  const registry = new ElearningPadPluginRegistry();
  const unregister = registry.registerDevOpsCommand({
    command: 'slo-check',
    description: 'Check service SLO burn rate',
    run: (args) => `SLO OK for ${args[0] ?? 'default'}`,
  });
  assert.equal(registry.runDevOpsCommand('slo-check', ['checkout-api']), 'SLO OK for checkout-api');
  unregister();
  assert.equal(registry.runDevOpsCommand('slo-check', ['checkout-api']), null);
});
