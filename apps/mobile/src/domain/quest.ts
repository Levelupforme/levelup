import { formatDayISO, parseDayParts, weekStartMondayISO } from './weeklyCheck.ts';

export const QUEST_CREATE_FEE = 50;
export const QUEST_DEFAULT_STAKE = 30;
export const QUEST_MIN_DAYS = 7;
export const QUEST_MAX_DAYS = 90;

export type QuestKind = 'place' | 'checklist';
export type QuestStatus = 'open' | 'active' | 'settled' | 'cancelled';

export type QuestParticipant = {
  userId: string;
  stake: number;
  joinedAt: string;
  weekHits: Record<string, number>;
  success?: boolean;
};

export type QuestPlace = {
  lat: number;
  lng: number;
  radiusM: number;
  dwellMinutes: number;
};

export type Quest = {
  id: string;
  title: string;
  kind: QuestKind;
  status: QuestStatus;
  ownerId: string;
  startDayISO: string;
  endDayISO: string;
  timesPerWeek: number;
  createFee: number;
  defaultStake: number;
  place?: QuestPlace;
  scheduleTitleHint?: string;
  participants: QuestParticipant[];
  settledAt?: string;
  payouts?: Record<string, number>;
  createdAt: string;
};

function createCap(level: number): number {
  if (level < 6) return 0;
  if (level === 6) return 1;
  if (level === 7) return 2;
  return 3;
}

function joinCap(level: number): number {
  if (level < 4) return 0;
  if (level <= 6) return 1;
  if (level === 7) return 2;
  return 3;
}

export function canCreateQuest(level: number, activeOwnedCount: number): boolean {
  return activeOwnedCount < createCap(level);
}

export function canJoinQuest(level: number, activeJoinedCount: number): boolean {
  return activeJoinedCount < joinCap(level);
}

export function requiredSuccessfulWeeks(startDayISO: string, endDayISO: string): number {
  const start = weekStartMondayISO(startDayISO);
  const endMonday = weekStartMondayISO(endDayISO);
  let count = 0;
  let cursor = parseDayParts(start).date;
  const last = parseDayParts(endMonday).date;
  while (cursor.getTime() <= last.getTime()) {
    count += 1;
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() + 7);
  }
  return Math.max(1, count);
}

export type CreateQuestInput = {
  id: string;
  title: string;
  kind: QuestKind;
  ownerId: string;
  startDayISO: string;
  endDayISO: string;
  timesPerWeek: number;
  createdAt: string;
  place?: QuestPlace;
  scheduleTitleHint?: string;
  stake?: number;
};

export function createQuestDraft(input: CreateQuestInput): Quest {
  const stake = input.stake ?? QUEST_DEFAULT_STAKE;
  return {
    id: input.id,
    title: input.title,
    kind: input.kind,
    status: 'open',
    ownerId: input.ownerId,
    startDayISO: input.startDayISO,
    endDayISO: input.endDayISO,
    timesPerWeek: Math.max(1, Math.min(7, input.timesPerWeek)),
    createFee: QUEST_CREATE_FEE,
    defaultStake: QUEST_DEFAULT_STAKE,
    place: input.place,
    scheduleTitleHint: input.scheduleTitleHint,
    participants: [
      {
        userId: input.ownerId,
        stake,
        joinedAt: input.createdAt,
        weekHits: {},
      },
    ],
    createdAt: input.createdAt,
  };
}

export function isQuestActive(quest: Quest): boolean {
  return quest.status === 'open' || quest.status === 'active';
}

export function joinQuest(
  quest: Quest,
  userId: string,
  joinedAt: string,
  stake = QUEST_DEFAULT_STAKE,
): Quest | null {
  if (!isQuestActive(quest)) return null;
  if (quest.participants.some((p) => p.userId === userId)) return quest;
  return {
    ...quest,
    status: 'active',
    participants: [
      ...quest.participants,
      { userId, stake, joinedAt, weekHits: {} },
    ],
  };
}

export function recordWeekHit(quest: Quest, userId: string, dayISO: string): Quest {
  const week = weekStartMondayISO(dayISO);
  return {
    ...quest,
    participants: quest.participants.map((p) => {
      if (p.userId !== userId) return p;
      const prev = p.weekHits[week] ?? 0;
      return { ...p, weekHits: { ...p.weekHits, [week]: prev + 1 } };
    }),
  };
}

export function participantSucceeded(quest: Quest, participant: QuestParticipant): boolean {
  const needWeeks = requiredSuccessfulWeeks(quest.startDayISO, quest.endDayISO);
  const start = weekStartMondayISO(quest.startDayISO);
  const endMonday = weekStartMondayISO(quest.endDayISO);
  let okWeeks = 0;
  let cursor = parseDayParts(start).date;
  const last = parseDayParts(endMonday).date;
  while (cursor.getTime() <= last.getTime()) {
    const key = formatDayISO(cursor);
    if ((participant.weekHits[key] ?? 0) >= quest.timesPerWeek) okWeeks += 1;
    cursor = new Date(cursor);
    cursor.setDate(cursor.getDate() + 7);
  }
  return okWeeks >= needWeeks;
}
