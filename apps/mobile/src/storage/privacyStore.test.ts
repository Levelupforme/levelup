import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMemoryPrivacyRepository,
  defaultPrivacyState,
  parseStoredPrivacy,
} from './privacyStore.ts';

test('defaultPrivacyState is sensitive OFF with no places', () => {
  const s = defaultPrivacyState();
  assert.equal(s.sensitiveEnabled, false);
  assert.deepEqual(s.places, []);
});

test('parseStoredPrivacy keeps places when sensitive toggled off', () => {
  const raw = JSON.stringify({
    sensitiveEnabled: false,
    places: [{ id: 'p1', label: 'home', name: '집', address: '서울시 어딘가' }],
  });
  const s = parseStoredPrivacy(raw);
  assert.equal(s.sensitiveEnabled, false);
  assert.equal(s.places[0]?.address, '서울시 어딘가');
});

test('memory repo round-trips', async () => {
  const repo = createMemoryPrivacyRepository();
  await repo.save({
    sensitiveEnabled: true,
    places: [{ id: 'p1', label: 'gym', name: '헬스장', address: '강남' }],
  });
  const loaded = await repo.load();
  assert.equal(loaded.sensitiveEnabled, true);
  assert.equal(loaded.places.length, 1);
});
