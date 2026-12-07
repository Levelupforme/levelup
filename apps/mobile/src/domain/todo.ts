export type Todo = {
  id: string;
  title: string;
  done: boolean;
  doneAt: string | null;
  dueDayISO: string | null;
  createdAt: string;
};

function newId(): string {
  return `todo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createTodo(
  input: { title: string; dueDayISO?: string | null },
  nowISO: string = new Date().toISOString(),
): Todo {
  return {
    id: newId(),
    title: input.title.trim(),
    done: false,
    doneAt: null,
    dueDayISO: input.dueDayISO ?? null,
    createdAt: nowISO,
  };
}

export function toggleTodo(todo: Todo, atISO: string = new Date().toISOString()): Todo {
  return todo.done ? { ...todo, done: false, doneAt: null } : { ...todo, done: true, doneAt: atISO };
}

export function isOverdue(todo: Todo, todayISO: string): boolean {
  return !todo.done && todo.dueDayISO !== null && todo.dueDayISO < todayISO;
}

/** Open first (earliest due, no-due last, then oldest), then done (latest first). */
export function sortTodos(todos: Todo[]): Todo[] {
  const open = todos
    .filter((t) => !t.done)
    .sort((a, b) => {
      if (a.dueDayISO !== b.dueDayISO) {
        if (a.dueDayISO === null) return 1;
        if (b.dueDayISO === null) return -1;
        return a.dueDayISO.localeCompare(b.dueDayISO);
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
  const done = todos.filter((t) => t.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
  return [...open, ...done];
}

/** Open todos due today or earlier. */
export function dueTodos(todos: Todo[], todayISO: string): Todo[] {
  return sortTodos(todos).filter((t) => !t.done && t.dueDayISO !== null && t.dueDayISO <= todayISO);
}
