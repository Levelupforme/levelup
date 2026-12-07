import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { loadLocalEnvFiles } from './loadEnv.ts';

loadLocalEnvFiles();
import {
  resolveLLMAdapterFromEnv,
  type AssistantProvider,
} from './adapters/index.ts';
import type { ConversationMessage, ReasoningEffort } from './adapters/types.ts';
import { InMemoryAssistantMemoryStore } from './memoryStore.ts';
import { runAssistantChat } from './orchestrator.ts';
import type { AssistantDailyReview, AssistantScheduleItem } from './types.ts';

const SAMPLE_DAY = '2026-12-07';
const SAMPLE_NOW = '2026-12-07T09:00:00+09:00';
const SAMPLE_TZ = 'Asia/Seoul';

const SAMPLE_SCHEDULES: AssistantScheduleItem[] = [
  {
    id: 'p-1',
    title: '주간 팀 스탠드업',
    kind: 'event',
    category: 'mind',
    startsAt: '2026-12-07T10:00:00+09:00',
    endsAt: '2026-12-07T10:30:00+09:00',
    status: 'pending',
    completedAt: null,
  },
  {
    id: 'p-2',
    title: '강남 클라이언트 발표 미팅',
    kind: 'event',
    category: 'bond',
    startsAt: '2026-12-07T14:00:00+09:00',
    endsAt: '2026-12-07T15:30:00+09:00',
    status: 'pending',
    completedAt: null,
  },
  {
    id: 'p-3',
    title: '어제 영어 말하기 연습',
    kind: 'task',
    category: 'mind',
    startsAt: '2026-12-06T20:00:00+09:00',
    endsAt: '2026-12-06T20:45:00+09:00',
    status: 'missed',
    completedAt: null,
  },
  {
    id: 'p-4',
    title: '백엔드 API 설계 작업',
    kind: 'task',
    category: 'mind',
    startsAt: '2026-12-05T19:00:00+09:00',
    endsAt: '2026-12-05T21:00:00+09:00',
    status: 'completed',
    completedAt: '2026-12-05T20:55:00+09:00',
  },
];

const SAMPLE_REVIEWS: AssistantDailyReview[] = [
  {
    dayISO: '2026-12-06',
    metrics: {
      completionRate: 0.67,
      onTimeRate: 0.5,
      total: 3,
      eligible: 3,
      completed: 2,
    },
    memo: '저녁 공부 집중은 잘됐는데 오전에 조금 밀렸어요.',
    createdAt: '2026-12-06T22:30:00+09:00',
  },
];

function parseArgs(argv: string[]) {
  let provider: AssistantProvider | undefined;
  let model: string | undefined;
  let effort: ReasoningEffort | undefined;
  let promptText: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--provider' && argv[i + 1]) {
      const val = argv[i + 1];
      if (val === 'openai' || val === 'anthropic') provider = val;
      i += 1;
    } else if (arg === '--model' && argv[i + 1]) {
      model = argv[i + 1];
      i += 1;
    } else if (arg === '--effort' && argv[i + 1]) {
      const val = argv[i + 1];
      if (val === 'none' || val === 'low' || val === 'medium' || val === 'high') {
        effort = val;
      }
      i += 1;
    } else if (arg === '--prompt' && argv[i + 1]) {
      promptText = argv[i + 1];
      i += 1;
    }
  }
  return { provider, model, effort, promptText };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env: NodeJS.ProcessEnv = { ...process.env };
  if (args.provider) env.ASSISTANT_LLM_PROVIDER = args.provider;
  if (args.model) env.ASSISTANT_LLM_MODEL = args.model;
  if (args.effort) env.ASSISTANT_REASONING_EFFORT = args.effort;

  const adapter = resolveLLMAdapterFromEnv(env);
  if (!adapter) {
    console.log('⚠️  LLM API 키가 설정되지 않았습니다.');
    console.log('   OPENAI_API_KEY 또는 ANTHROPIC_API_KEY를 설정한 뒤 다시 실행해 주세요.');
    console.log('   예) OPENAI_API_KEY=sk-... npm run assistant:playground');
    console.log('   예) ASSISTANT_LLM_PROVIDER=anthropic ANTHROPIC_API_KEY=sk-ant-... npm run assistant:playground');
    process.exitCode = 1;
    return;
  }

  const memoryStore = new InMemoryAssistantMemoryStore();
  await memoryStore.save('playground-user', {
    preferences: {
      preferredFocusWindows: ['weekday_evening'],
      needsBufferBetweenEvents: true,
      weekendRestPreferred: true,
      notes: ['저녁 시간대 집중이 잘 됨'],
    },
    goals: [
      {
        id: 'goal-expo-en',
        title: '해외 전시회 영어 회화',
        targetOutcome: '제품 질문에 간단히 영어로 답하기',
        deadlineISO: '2027-03-01',
        weeklyTargetMinutes: 180,
        milestones: ['자주 쓰는 질문 표현 10개 익히기', '제품 소개 3문장 말하기'],
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ],
    recentDismissals: [],
  });

  const history: ConversationMessage[] = [];
  const runTurn = async (userText: string) => {
    const start = Date.now();
    const res = await runAssistantChat(
      {
        userId: 'playground-user',
        message: userText,
        messages: history,
        context: {
          dayISO: SAMPLE_DAY,
          nowISO: SAMPLE_NOW,
          timezone: SAMPLE_TZ,
          schedules: SAMPLE_SCHEDULES,
          reviews: SAMPLE_REVIEWS,
        },
      },
      { adapter, memoryStore, timeoutMs: 25_000 },
    );
    const ms = Date.now() - start;
    history.push({ role: 'user', content: userText });
    history.push({ role: 'assistant', content: res.text });

    console.log(`\n🤖 [${res.meta.provider}/${res.meta.model}] (${ms}ms, steps=${res.meta.stepsUsed}, tools=${res.meta.toolsUsed.join(',') || 'none'})`);
    console.log(res.text);
    if (res.proposal) {
      console.log('📅 Proposal:', JSON.stringify(res.proposal, null, 2));
    }
    if (res.navigate) {
      console.log('🧭 Navigate:', res.navigate);
    }
    if (res.meta.conflictWarning) {
      console.log('⚠️  Conflict:', res.meta.conflictWarning);
    }
  };

  if (args.promptText) {
    await runTurn(args.promptText);
    return;
  }

  console.log(`=== LevelUp Assistant Playground (${adapter.provider} / ${adapter.model}) ===`);
  console.log(`샘플 기준일: ${SAMPLE_DAY} (${SAMPLE_TZ}) | 명령어: /memory, /reset, exit`);

  const rl = readline.createInterface({ input, output });
  try {
    while (true) {
      const line = (await rl.question('\n나> ')).trim();
      if (!line) continue;
      if (line === 'exit' || line === 'quit') break;
      if (line === '/reset') {
        history.length = 0;
        console.log('대화 히스토리를 초기화했어요.');
        continue;
      }
      if (line === '/memory') {
        const mem = await memoryStore.get('playground-user');
        console.log(JSON.stringify(mem, null, 2));
        continue;
      }
      try {
        await runTurn(line);
      } catch (err) {
        console.error('오류:', err instanceof Error ? err.message : String(err));
      }
    }
  } finally {
    rl.close();
  }
}

void main();
