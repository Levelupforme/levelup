import type { ScheduleItem } from './schedule.ts';

const DAY_MIN = 24 * 60;

export type GridBlock = { item: ScheduleItem; startMin: number; endMin: number; col: number; cols: number };
export type GridOverflow = { startMin: number; endMin: number; col: number; cols: number; hidden: ScheduleItem[] };

type Placed = { item: ScheduleItem; startMin: number; endMin: number; col: number };

function dayStartMs(dayISO: string): number {
  const [y, m, d] = dayISO.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** Lays out one day's items into side-by-side columns per overlapping cluster. */
export function layoutDay(
  items: ScheduleItem[],
  dayISO: string,
  maxCols = 3,
): { blocks: GridBlock[]; overflows: GridOverflow[] } {
  const base = dayStartMs(dayISO);
  const spans = items
    .map((item) => ({
      item,
      startMin: Math.max(0, (new Date(item.startsAt).getTime() - base) / 60000),
      endMin: Math.min(DAY_MIN, (new Date(item.endsAt).getTime() - base) / 60000),
    }))
    .filter((s) => s.endMin > s.startMin)
    .sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);

  const blocks: GridBlock[] = [];
  const overflows: GridOverflow[] = [];

  const flush = (cluster: Placed[], colCount: number) => {
    if (cluster.length === 0) return;
    if (colCount <= maxCols) {
      for (const p of cluster) blocks.push({ ...p, cols: colCount });
      return;
    }
    const keep = maxCols - 1;
    const hidden = cluster.filter((p) => p.col >= keep);
    for (const p of cluster) if (p.col < keep) blocks.push({ ...p, cols: maxCols });
    overflows.push({
      startMin: Math.min(...hidden.map((p) => p.startMin)),
      endMin: Math.max(...hidden.map((p) => p.endMin)),
      col: keep,
      cols: maxCols,
      hidden: hidden.map((p) => p.item),
    });
  };

  let cluster: Placed[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -1;
  for (const s of spans) {
    if (s.startMin >= clusterEnd) {
      flush(cluster, colEnds.length);
      cluster = [];
      colEnds = [];
    }
    let col = colEnds.findIndex((end) => end <= s.startMin);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(s.endMin);
    } else {
      colEnds[col] = s.endMin;
    }
    cluster.push({ ...s, col });
    clusterEnd = Math.max(clusterEnd, s.endMin);
  }
  flush(cluster, colEnds.length);

  return { blocks, overflows };
}

/** Visible hour window: 8–22 by default, widened to fit every span. */
export function gridHourRange(spans: { startMin: number; endMin: number }[]): { startHour: number; endHour: number } {
  let startHour = 8;
  let endHour = 22;
  for (const s of spans) {
    startHour = Math.min(startHour, Math.floor(s.startMin / 60));
    endHour = Math.max(endHour, Math.ceil(s.endMin / 60));
  }
  return { startHour: Math.max(0, startHour), endHour: Math.min(24, endHour) };
}
