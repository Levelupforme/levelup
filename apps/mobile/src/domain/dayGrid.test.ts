import assert from 'node:assert/strict';
import test from 'node:test';

import { gridHourRange, layoutDay } from './dayGrid.ts';
import { createScheduleItem } from './schedule.ts';

const day = '2026-12-07';

function at(dayISO: string, hour: number, minute = 0): string {
  const [y, m, d] = dayISO.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute, 0, 0).toISOString();
}

function item(title: string, sh: number, sm: number, eh: number, em: number, endDay = day) {
  return createScheduleItem({ title, kind: 'event', startsAt: at(day, sh, sm), endsAt: at(endDay, eh, em) });
}

function byTitle(blocks: ReturnType<typeof layoutDay>['blocks']) {
  return Object.fromEntries(blocks.map((b) => [b.item.title, b]));
}

test('layoutDay gives a lone item the full width and minute offsets', () => {
  const { blocks, overflows } = layoutDay([item('Gym', 7, 0, 8, 30)], day);
  assert.equal(overflows.length, 0);
  assert.deepEqual(
    { start: blocks[0].startMin, end: blocks[0].endMin, col: blocks[0].col, cols: blocks[0].cols },
    { start: 420, end: 510, col: 0, cols: 1 },
  );
});

test('layoutDay places overlapping items side by side and reuses freed columns', () => {
  const items = [
    item('점심', 13, 0, 14, 0),
    item('회의', 13, 30, 15, 0),
    item('리뷰', 13, 30, 14, 30),
    item('통화', 14, 0, 14, 30),
    item('독서', 14, 30, 15, 30),
    item('Gym', 7, 0, 8, 0),
  ];
  const b = byTitle(layoutDay(items, day).blocks);
  assert.equal(b['Gym'].cols, 1);
  assert.equal(b['점심'].col, 0);
  assert.equal(b['통화'].col, 0);
  assert.equal(b['독서'].col, 0);
  assert.equal(new Set([b['점심'].col, b['회의'].col, b['리뷰'].col]).size, 3);
  for (const t of ['점심', '회의', '리뷰', '통화', '독서']) assert.equal(b[t].cols, 3);
});

test('layoutDay folds columns beyond maxCols into one overflow slot', () => {
  const items = [
    item('A', 10, 0, 11, 0),
    item('B', 10, 0, 11, 0),
    item('C', 10, 0, 11, 0),
    item('D', 10, 30, 11, 30),
  ];
  const { blocks, overflows } = layoutDay(items, day, 3);
  assert.equal(blocks.length, 2);
  assert.ok(blocks.every((x) => x.cols === 3 && x.col < 2));
  assert.equal(overflows.length, 1);
  assert.equal(overflows[0].col, 2);
  assert.equal(overflows[0].hidden.length, 2);
  assert.equal(overflows[0].startMin, 600);
  assert.equal(overflows[0].endMin, 690);

  const expanded = layoutDay(items, day, Infinity);
  assert.equal(expanded.blocks.length, 4);
  assert.equal(expanded.overflows.length, 0);
});

test('layoutDay clips items that run past midnight to the day', () => {
  const { blocks } = layoutDay([item('Late', 22, 0, 2, 0, '2026-12-08')], day);
  assert.equal(blocks[0].startMin, 1320);
  assert.equal(blocks[0].endMin, 1440);
});

test('gridHourRange covers 8-22 by default and stretches to fit items', () => {
  assert.deepEqual(gridHourRange([]), { startHour: 8, endHour: 22 });
  assert.deepEqual(gridHourRange([{ startMin: 390, endMin: 1410 }]), { startHour: 6, endHour: 24 });
});
