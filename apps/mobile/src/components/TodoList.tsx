import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { isOverdue, sortTodos, type Todo } from '../domain/todo';
import { useTodos } from '../state/TodoContext';
import { colors, radii } from '../theme/tokens';
import { SoftCard } from './SoftCard';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function dueLabel(todo: Todo, todayISO: string): string | null {
  if (!todo.dueDayISO) return null;
  const [, m, d] = todo.dueDayISO.split('-').map(Number);
  if (isOverdue(todo, todayISO)) return `마감 지남 · ${m}/${d}`;
  if (todo.dueDayISO === todayISO) return '오늘까지';
  return `${m}/${d}까지`;
}

export function TodoRow({
  todo,
  todayISO,
  onToggle,
  onRemove,
}: {
  todo: Todo;
  todayISO: string;
  onToggle: (id: string) => void;
  onRemove?: (id: string) => void;
}) {
  const label = dueLabel(todo, todayISO);
  const overdue = isOverdue(todo, todayISO);
  return (
    <SoftCard style={styles.row}>
      <Pressable
        accessibilityLabel={`${todo.title} 완료 토글`}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: todo.done }}
        hitSlop={10}
        onPress={() => onToggle(todo.id)}
        style={[styles.checkbox, todo.done && styles.checkboxChecked]}
      >
        {todo.done ? <Text style={styles.checkmark}>✓</Text> : null}
      </Pressable>
      <View style={styles.rowText}>
        <Text numberOfLines={2} style={[styles.title, todo.done && styles.titleDone]}>
          {todo.title}
        </Text>
        {label && !todo.done ? <Text style={[styles.due, overdue && styles.dueOverdue]}>{label}</Text> : null}
      </View>
      {onRemove ? (
        <Pressable
          accessibilityLabel={`${todo.title} 삭제`}
          accessibilityRole="button"
          hitSlop={10}
          onPress={() => onRemove(todo.id)}
        >
          <Text style={styles.remove}>×</Text>
        </Pressable>
      ) : null}
    </SoftCard>
  );
}

export function TodoList({ todayISO }: { todayISO: string }) {
  const { ready, todos, add, toggle, remove } = useTodos();
  const [title, setTitle] = useState('');
  const [due, setDue] = useState('');
  const [error, setError] = useState('');
  const sorted = useMemo(() => sortTodos(todos), [todos]);
  const open = sorted.filter((t) => !t.done);
  const done = sorted.filter((t) => t.done);

  async function handleAdd() {
    if (!title.trim()) return;
    const dueDay = due.trim();
    if (dueDay && !DAY_RE.test(dueDay)) {
      setError('마감은 2026-12-08 형식으로 입력해 주세요.');
      return;
    }
    setError('');
    await add({ title, dueDayISO: dueDay || null });
    setTitle('');
    setDue('');
  }

  return (
    <View style={styles.container}>
      <SoftCard style={styles.composer}>
        <TextInput
          onChangeText={setTitle}
          onSubmitEditing={() => void handleAdd()}
          placeholder="할 일을 입력하세요"
          placeholderTextColor={colors.textMuted}
          returnKeyType="done"
          style={styles.input}
          value={title}
        />
        <View style={styles.composerRow}>
          <TextInput
            onChangeText={setDue}
            placeholder="마감 2026-12-08 (선택)"
            placeholderTextColor={colors.textMuted}
            style={[styles.input, styles.dueInput]}
            value={due}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => void handleAdd()}
            style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
          >
            <Text style={styles.addText}>추가</Text>
          </Pressable>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </SoftCard>

      {!ready ? (
        <Text style={styles.empty}>할 일을 불러오는 중이에요.</Text>
      ) : open.length === 0 && done.length === 0 ? (
        <Text style={styles.empty}>시간 없이 해야 할 일을 적어 두세요.</Text>
      ) : null}

      {open.map((t) => (
        <TodoRow key={t.id} onRemove={(id) => void remove(id)} onToggle={(id) => void toggle(id)} todayISO={todayISO} todo={t} />
      ))}

      {done.length > 0 ? <Text style={styles.sectionLabel}>{`완료 ${done.length}`}</Text> : null}
      {done.map((t) => (
        <TodoRow key={t.id} onRemove={(id) => void remove(id)} onToggle={(id) => void toggle(id)} todayISO={todayISO} todo={t} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  composer: { gap: 10 },
  composerRow: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: colors.background,
    borderRadius: radii.card,
    color: colors.text,
    fontSize: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dueInput: { flex: 1, fontSize: 14 },
  addBtn: {
    alignItems: 'center',
    backgroundColor: colors.accentBlue,
    borderRadius: radii.pill,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  addText: { color: colors.card, fontSize: 15, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: 'center' },
  sectionLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '800', marginTop: 6 },
  row: { alignItems: 'center', flexDirection: 'row', gap: 14, paddingVertical: 14 },
  rowText: { flex: 1, gap: 4 },
  title: { color: colors.text, fontSize: 16, fontWeight: '700' },
  titleDone: { color: colors.textMuted, textDecorationLine: 'line-through' },
  due: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  dueOverdue: { color: colors.danger },
  remove: { color: colors.textMuted, fontSize: 22, fontWeight: '600', paddingHorizontal: 4 },
  checkbox: {
    alignItems: 'center',
    borderColor: colors.remaining,
    borderRadius: 14,
    borderWidth: 2,
    height: 28,
    justifyContent: 'center',
    width: 28,
  },
  checkboxChecked: { backgroundColor: colors.accentBlue, borderColor: colors.accentBlue },
  checkmark: { color: colors.card, fontSize: 16, fontWeight: '800', lineHeight: 17 },
  pressed: { opacity: 0.72 },
});
