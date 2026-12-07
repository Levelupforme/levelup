import type { CreateScheduleInput, ScheduleItem } from './schedule.ts';

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export type ScheduleConflict = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string;
};

/** Find existing non-skipped items that overlap the proposed window. */
export function findConflicts(
  items: ScheduleItem[],
  proposed: Pick<CreateScheduleInput, 'startsAt' | 'endsAt'>,
  opts?: { ignoreId?: string },
): ScheduleConflict[] {
  const start = Date.parse(proposed.startsAt);
  const end = Date.parse(proposed.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return [];

  const conflicts: ScheduleConflict[] = [];
  for (const item of items) {
    if (opts?.ignoreId && item.id === opts.ignoreId) continue;
    if (item.status === 'skipped') continue;
    const s = Date.parse(item.startsAt);
    const e = Date.parse(item.endsAt);
    if (!Number.isFinite(s) || !Number.isFinite(e)) continue;
    if (overlaps(start, end, s, e)) {
      conflicts.push({ id: item.id, title: item.title, startsAt: item.startsAt, endsAt: item.endsAt });
    }
  }
  return conflicts;
}

/** Ids of non-skipped items that overlap at least one other item. */
export function overlappingIds(items: ScheduleItem[]): Set<string> {
  const ids = new Set<string>();
  const active = items.filter((item) => item.status !== 'skipped');
  for (const item of active) {
    if (findConflicts(active, item, { ignoreId: item.id }).length > 0) ids.add(item.id);
  }
  return ids;
}

export function summarizeConflicts(conflicts: ScheduleConflict[]): string {
  if (conflicts.length === 0) return '';
  if (conflicts.length === 1) return `"${conflicts[0].title}"와(과) 시간이 겹쳐요.`;
  return `${conflicts.length}개 일정과 시간이 겹쳐요. 예: "${conflicts[0].title}"`;
}
