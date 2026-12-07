import assert from 'node:assert/strict';
import test from 'node:test';
import { createTodo, dueTodos, isOverdue, sortTodos, toggleTodo, type Todo } from './todo.ts';

function todo(title: string, patch: Partial<Todo> = {}): Todo {
  return { ...createTodo({ title }, '2026-12-01T00:00:00.000Z'), ...patch };
}

test('createTodo trims title, starts open, keeps optional due day', () => {
  const t = createTodo({ title: '  장보기 ', dueDayISO: '2026-12-08' }, '2026-12-07T01:00:00.000Z');
  assert.ok(t.id.startsWith('todo_'));
  assert.equal(t.title, '장보기');
  assert.equal(t.done, false);
  assert.equal(t.doneAt, null);
  assert.equal(t.dueDayISO, '2026-12-08');
  assert.equal(createTodo({ title: 'x' }).dueDayISO, null);
});

test('toggleTodo flips done and stamps doneAt', () => {
  const t = todo('a');
  const done = toggleTodo(t, '2026-12-07T02:00:00.000Z');
  assert.equal(done.done, true);
  assert.equal(done.doneAt, '2026-12-07T02:00:00.000Z');
  const reopened = toggleTodo(done);
  assert.equal(reopened.done, false);
  assert.equal(reopened.doneAt, null);
});

test('isOverdue only for open todos due before today', () => {
  assert.equal(isOverdue(todo('a', { dueDayISO: '2026-12-06' }), '2026-12-07'), true);
  assert.equal(isOverdue(todo('a', { dueDayISO: '2026-12-07' }), '2026-12-07'), false);
  assert.equal(isOverdue(todo('a', { dueDayISO: '2026-12-06', done: true }), '2026-12-07'), false);
  assert.equal(isOverdue(todo('a'), '2026-12-07'), false);
});

test('sortTodos puts open first by due day (no due last), then done by latest', () => {
  const noDue = todo('noDue');
  const late = todo('late', { dueDayISO: '2026-12-09' });
  const early = todo('early', { dueDayISO: '2026-12-05' });
  const doneOld = todo('doneOld', { done: true, doneAt: '2026-12-01T00:00:00.000Z' });
  const doneNew = todo('doneNew', { done: true, doneAt: '2026-12-06T00:00:00.000Z' });
  const titles = sortTodos([doneOld, noDue, late, doneNew, early]).map((t) => t.title);
  assert.deepEqual(titles, ['early', 'late', 'noDue', 'doneNew', 'doneOld']);
});

test('dueTodos returns open todos due today or earlier, sorted', () => {
  const list = [
    todo('today', { dueDayISO: '2026-12-07' }),
    todo('past', { dueDayISO: '2026-12-01' }),
    todo('future', { dueDayISO: '2026-12-08' }),
    todo('none'),
    todo('doneToday', { dueDayISO: '2026-12-07', done: true, doneAt: '2026-12-07T00:00:00.000Z' }),
  ];
  assert.deepEqual(dueTodos(list, '2026-12-07').map((t) => t.title), ['past', 'today']);
});
