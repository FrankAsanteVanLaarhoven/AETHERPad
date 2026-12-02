import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoomFromTemplate, runLocalAssistant } from '../dist/index.js';

test('createRoomFromTemplate creates populated workshop room with tutor reviews and blackboard', () => {
  const room = createRoomFromTemplate('cohort-lab-01', 'workshop-studio');
  assert.equal(room.slug, 'cohort-lab-01');
  assert.ok(room.lines.length >= 10);
  assert.ok(room.attendance.length >= 4);
  assert.ok(room.exercises[0].responses.length >= 3);
  assert.ok(room.tutorReviews.length >= 1);
  assert.equal(room.blackboardSurface, 'blackboard');
});

test('runLocalAssistant synthesizes cohort responses into themed clusters', () => {
  const res = runLocalAssistant({
    provider: 'local',
    action: 'synthesize-cohort',
    prompt: 'Cluster responses',
    context: {
      exerciseResponses: [
        { authorName: 'Soren', content: 'Array slice in-place mutation needs clone()' },
        { authorName: 'Amara', content: 'SQL GROUP BY cardinality error' },
        { authorName: 'Marcus', content: 'NameError typo in variable name' },
      ],
    },
  });
  assert.equal(res.mode, 'local-offline');
  assert.match(res.summary, /Synthesized 3 cohort submissions/);
  assert.ok((res.suggestedActions?.length ?? 0) > 0);
});

test('runLocalAssistant devops-lint flags root container and latest tag', () => {
  const res = runLocalAssistant({
    provider: 'local',
    action: 'devops-lint',
    prompt: 'Lint Dockerfile',
    context: { code: 'FROM python:latest\nRUN pip install flask' },
  });
  assert.ok(res.bullets.some((b) => b.includes(':latest')));
  assert.ok(res.bullets.some((b) => b.includes('USER')));
});
