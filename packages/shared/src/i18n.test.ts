import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SUPPORTED_LANGUAGES,
  getLanguageMeta,
  t,
  translateTextOffline,
  WORLD_CLOCK_CITIES,
  formatCityClock,
  buildMultiZoneSchedule,
} from '../dist/index.js';

test('supports exactly 30 languages with RTL metadata and UI strings', () => {
  assert.equal(SUPPORTED_LANGUAGES.length, 30);
  assert.equal(getLanguageMeta('ar').dir, 'rtl');
  assert.equal(getLanguageMeta('he').dir, 'rtl');
  assert.equal(getLanguageMeta('fa').dir, 'rtl');
  assert.equal(getLanguageMeta('ur').dir, 'rtl');
  assert.equal(getLanguageMeta('fr').dir, 'ltr');

  for (const lang of SUPPORTED_LANGUAGES) {
    assert.ok(t(lang.code, 'worldClock').length > 0, `Missing worldClock for ${lang.code}`);
    assert.ok(t(lang.code, 'translate').length > 0, `Missing translate for ${lang.code}`);
  }
});

test('offline translator returns localized output for Spanish and Arabic', () => {
  const es = translateTextOffline('Welcome to the workshop exercise', 'es');
  assert.match(es.translated, /Bienvenidos/i);
  const ar = translateTextOffline('Welcome to the workshop', 'ar');
  assert.match(ar.translated, /العربية/);
});

test('world clock formats cities and builds multi-timezone overlap schedule', () => {
  assert.ok(WORLD_CLOCK_CITIES.length >= 15);
  const clock = formatCityClock(WORLD_CLOCK_CITIES[1], new Date('2026-12-02T14:00:00Z'));
  assert.equal(clock.city, 'London');
  assert.match(clock.time, /^\d{2}:\d{2}:\d{2}$/);
  const sched = buildMultiZoneSchedule(14, 0, ['london', 'accra', 'new-york', 'tokyo']);
  assert.equal(sched.length, 4);
});
