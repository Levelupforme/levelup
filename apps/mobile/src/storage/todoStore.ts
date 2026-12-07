import AsyncStorage from '@react-native-async-storage/async-storage';

import type { Todo } from '../domain/todo.ts';

const KEY = 'levelup.todos.v1';

export type TodoRepository = {
  load: () => Promise<Todo[]>;
  save: (todos: Todo[]) => Promise<void>;
};

function parseTodo(value: unknown): Todo | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  if (typeof row.id !== 'string' || typeof row.title !== 'string') return null;
  return {
    id: row.id,
    title: row.title,
    done: row.done === true,
    doneAt: typeof row.doneAt === 'string' ? row.doneAt : null,
    dueDayISO: typeof row.dueDayISO === 'string' ? row.dueDayISO : null,
    createdAt: typeof row.createdAt === 'string' ? row.createdAt : new Date(0).toISOString(),
  };
}

export function parseStoredTodos(raw: string | null): Todo[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.map(parseTodo).filter((t): t is Todo => t !== null);
  } catch {
    return [];
  }
}

export function createMemoryTodoRepository(seed: Todo[] = []): TodoRepository {
  let todos = structuredClone(seed);
  return {
    async load() {
      return structuredClone(todos);
    },
    async save(next) {
      todos = structuredClone(next);
    },
  };
}

export function createAsyncTodoRepository(): TodoRepository {
  return {
    async load() {
      return parseStoredTodos(await AsyncStorage.getItem(KEY));
    },
    async save(todos) {
      await AsyncStorage.setItem(KEY, JSON.stringify(todos));
    },
  };
}
