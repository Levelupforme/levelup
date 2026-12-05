import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createEmptyFriendState,
  createMemoryFriendRepository,
  parseStoredFriendState,
} from './friendStore.ts';

test('parseStoredFriendState returns empty for bad JSON', () => {
  for (const raw of [null, '', '{', '[]', 'null']) {
    assert.deepEqual(parseStoredFriendState(raw), createEmptyFriendState());
  }
});

test('memory repository round-trips friends', async () => {
  const repo = createMemoryFriendRepository({
    friends: [{ code: 'ABCD2345', displayName: 'A', level: 4, stickers: [], skinId: 'default' }],
  });
  const loaded = await repo.load();
  loaded.friends[0].displayName = 'mut';
  assert.equal((await repo.load()).friends[0].displayName, 'A');
});
