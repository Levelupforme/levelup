import { participantSucceeded, type Quest } from './quest.ts';

export function settleQuest(
  quest: Quest,
  settledAt: string,
): { quest: Quest; payouts: Record<string, number>; burned: number } {
  const marked = quest.participants.map((p) => ({
    ...p,
    success: p.success ?? participantSucceeded(quest, p),
  }));
  const pool = marked.reduce((sum, p) => sum + Math.max(0, p.stake), 0);
  const winners = marked.filter((p) => p.success);
  const payouts: Record<string, number> = {};
  for (const p of marked) payouts[p.userId] = 0;

  let burned = pool;
  if (winners.length > 0) {
    const each = Math.floor(pool / winners.length);
    burned = pool - each * winners.length;
    for (const w of winners) payouts[w.userId] = each;
  }

  return {
    burned,
    payouts,
    quest: {
      ...quest,
      participants: marked,
      status: 'settled',
      settledAt,
      payouts,
    },
  };
}
