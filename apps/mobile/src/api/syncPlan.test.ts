import assert from 'node:assert/strict';
import test from 'node:test';
import { decideSyncAction, localDocumentHasData, syncMetaKey } from './syncPlan.ts';

test('sync meta keys are the AsyncStorage stamps', () => {
  assert.equal(syncMetaKey('schedules'), 'levelup.sync.schedulesUpdatedAt');
  assert.equal(syncMetaKey('progress'), 'levelup.sync.progressUpdatedAt');
  assert.equal(syncMetaKey('reviews'), 'levelup.sync.reviewsUpdatedAt');
  assert.equal(syncMetaKey('quests'), 'levelup.sync.questsUpdatedAt');
  assert.equal(syncMetaKey('friends'), 'levelup.sync.friendsUpdatedAt');
});

test('pull when the server stamp is newer or this device has never synced', () => {
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: '2026-12-06T03:00:00.000Z',
      localUpdatedAt: null,
      localHasData: true,
    }),
    'pull',
  );
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: '2026-12-06T03:00:00.000Z',
      localUpdatedAt: '2026-12-06T02:00:00.000Z',
      localHasData: true,
    }),
    'pull',
  );
});

test('push when local data exists and the server is empty, older, or equal', () => {
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: null,
      localUpdatedAt: null,
      localHasData: true,
    }),
    'push',
  );
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: '2026-12-06T02:00:00.000Z',
      localUpdatedAt: '2026-12-06T03:00:00.000Z',
      localHasData: true,
    }),
    'push',
  );
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: '2026-12-06T03:00:00.000Z',
      localUpdatedAt: '2026-12-06T03:00:00.000Z',
      localHasData: true,
    }),
    'push',
  );
});

test('skip when there is nothing on the server and nothing local to upload', () => {
  assert.equal(
    decideSyncAction({
      serverUpdatedAt: null,
      localUpdatedAt: null,
      localHasData: false,
    }),
    'skip',
  );
});

test('local document presence treats a sync stamp as data and ignores empty first-run schedules', () => {
  assert.equal(localDocumentHasData('schedules', [], null), false);
  assert.equal(localDocumentHasData('schedules', [{ id: 'a' }], null), true);
  assert.equal(localDocumentHasData('schedules', [], '2026-12-06T03:00:00.000Z'), true);
  assert.equal(localDocumentHasData('progress', { xp: 0 }, null), true);
  assert.equal(localDocumentHasData('reviews', null, null), false);
});
