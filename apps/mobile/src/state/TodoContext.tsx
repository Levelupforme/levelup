import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { createTodo, toggleTodo, type Todo } from '../domain/todo';
import { createAsyncTodoRepository } from '../storage/todoStore';

type TodoContextValue = {
  ready: boolean;
  todos: Todo[];
  add: (input: { title: string; dueDayISO?: string | null }) => Promise<void>;
  toggle: (id: string) => Promise<void>;
  remove: (id: string) => Promise<void>;
};

const TodoContext = createContext<TodoContextValue | null>(null);
const repo = createAsyncTodoRepository();

export function TodoProvider({ children }: { children: ReactNode }) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [ready, setReady] = useState(false);
  const saveChain = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    (async () => {
      try {
        setTodos(await repo.load());
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persistFrom = useCallback(async (updater: (prev: Todo[]) => Todo[]) => {
    const next = await new Promise<Todo[]>((resolve) => {
      setTodos((prev) => {
        const updated = updater(prev);
        resolve(updated);
        return updated;
      });
    });
    saveChain.current = saveChain.current.then(() => repo.save(next)).catch(() => undefined);
    await saveChain.current;
  }, []);

  const add = useCallback(
    async (input: { title: string; dueDayISO?: string | null }) => {
      if (!input.title.trim()) return;
      await persistFrom((prev) => [...prev, createTodo(input)]);
    },
    [persistFrom],
  );

  const toggle = useCallback(
    async (id: string) => {
      await persistFrom((prev) => prev.map((t) => (t.id === id ? toggleTodo(t) : t)));
    },
    [persistFrom],
  );

  const remove = useCallback(
    async (id: string) => {
      await persistFrom((prev) => prev.filter((t) => t.id !== id));
    },
    [persistFrom],
  );

  const value = useMemo(() => ({ ready, todos, add, toggle, remove }), [ready, todos, add, toggle, remove]);

  return <TodoContext.Provider value={value}>{children}</TodoContext.Provider>;
}

export function useTodos() {
  const ctx = useContext(TodoContext);
  if (!ctx) throw new Error('useTodos requires TodoProvider');
  return ctx;
}
