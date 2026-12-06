import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createEmptyProfile,
  createMemoryProgressRepository,
  parseStoredProfile,
} from './progressStore.ts';

test('parseStoredProfile returns empty on null/corrupt', () => {
  assert.equal(parseStoredProfile(null).xp, 0);
  assert.equal(parseStoredProfile('{').xp, 0);
  assert.equal(parseStoredProfile('[]').xp, 0);
});

test('parseStoredProfile keeps valid fields', () => {
  const raw = JSON.stringify({
    xp: 120,
    points: 5,
    bond: 3,
    streak: { current: 2, longest: 4, lastSettledDayISO: '2026-12-05', claimedMilestones: [3] },
    awardedCheckins: ['2026-12-06:sch_1'],
    stickers: ['sticker_spark'],
    lastReaction: 'hi',
  });
  const p = parseStoredProfile(raw);
  assert.equal(p.xp, 120);
  assert.equal(p.streak.current, 2);
  assert.deepEqual(p.stickers, ['sticker_spark']);
  assert.equal(p.displayName, '친구');
});

test('parseStoredProfile keeps displayName', () => {
  const raw = JSON.stringify({ ...createEmptyProfile(), displayName: 'Chris' });
  assert.equal(parseStoredProfile(raw).displayName, 'Chris');
});

test('memory repository roundtrip', async () => {
  const repo = createMemoryProgressRepository();
  const next = createEmptyProfile();
  next.xp = 40;
  await repo.save(next);
  const loaded = await repo.load();
  assert.equal(loaded.xp, 40);
});
