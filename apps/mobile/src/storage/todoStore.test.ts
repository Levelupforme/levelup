import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryTodoRepository, parseStoredTodos } from './todoStore.ts';

test('parseStoredTodos falls back to empty on missing or broken data', () => {
  assert.deepEqual(parseStoredTodos(null), []);
  assert.deepEqual(parseStoredTodos('{oops'), []);
  assert.deepEqual(parseStoredTodos('{"a":1}'), []);
});

test('parseStoredTodos drops invalid rows and normalizes optionals', () => {
  const raw = JSON.stringify([
    { id: 't1', title: '장보기', done: false, doneAt: null, dueDayISO: '2026-12-08', createdAt: 'c' },
    { id: 't2', title: '빨래', done: true, doneAt: 'd', createdAt: 'c' },
    { id: 3, title: 'bad' },
  ]);
  const todos = parseStoredTodos(raw);
  assert.equal(todos.length, 2);
  assert.equal(todos[0].dueDayISO, '2026-12-08');
  assert.equal(todos[1].dueDayISO, null);
  assert.equal(todos[1].doneAt, 'd');
});

test('memory repo round-trips', async () => {
  const repo = createMemoryTodoRepository();
  await repo.save([{ id: 't1', title: 'a', done: false, doneAt: null, dueDayISO: null, createdAt: 'c' }]);
  assert.equal((await repo.load()).length, 1);
});
