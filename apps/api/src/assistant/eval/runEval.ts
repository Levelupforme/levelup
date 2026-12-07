import { loadLocalEnvFiles } from '../loadEnv.ts';
import {
  resolveLLMAdapterFromEnv,
  type AssistantProvider,
} from '../adapters/index.ts';

loadLocalEnvFiles();
import type { LLMAdapter } from '../adapters/types.ts';
import { GOLDEN_CASES, type GoldenCase } from './goldenCases.ts';
import { InMemoryAssistantMemoryStore } from '../memoryStore.ts';
import { runAssistantChat } from '../orchestrator.ts';
import { getToolSpecs } from '../tools/registry.ts';
import { emptyAssistantMemory } from '../types.ts';

type EvalMode = 'dry-run' | 'live';

type CaseOutcome = {
  id: string;
  passed: boolean;
  reasons: string[];
  latencyMs: number;
  toolsUsed: string[];
  stepsUsed: number;
};

function parseFlags(argv: string[]) {
  let dryRun = argv.includes('--dry-run');
  const forceLive = argv.includes('--live');
  let providerArg: 'openai' | 'anthropic' | 'both' | undefined;
  let limit: number | undefined;
  let caseId: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--provider' && argv[i + 1]) {
      const val = argv[i + 1];
      if (val === 'openai' || val === 'anthropic' || val === 'both') {
        providerArg = val;
      }
      i += 1;
    } else if (arg === '--limit' && argv[i + 1]) {
      const n = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(n) && n > 0) limit = n;
      i += 1;
    } else if (arg === '--id' && argv[i + 1]) {
      caseId = argv[i + 1];
      i += 1;
    }
  }

  return { dryRun, forceLive, providerArg, limit, caseId };
}

function validateGoldenCasesStructure(cases: GoldenCase[]): string[] {
  const errors: string[] = [];
  const seenIds = new Set<string>();
  const knownTools = new Set(getToolSpecs().map((t) => t.name));

  if (cases.length < 30) {
    errors.push(`Expected at least 30 golden cases, found ${cases.length}`);
  }

  for (const c of cases) {
    if (!c.id || seenIds.has(c.id)) {
      errors.push(`Duplicate or empty case id: ${c.id}`);
    }
    seenIds.add(c.id);

    if (!c.userMessage.trim()) {
      errors.push(`Case ${c.id} has empty userMessage`);
    }
    if (!Number.isFinite(Date.parse(c.context.nowISO))) {
      errors.push(`Case ${c.id} has invalid context.nowISO: ${c.context.nowISO}`);
    }
    for (const s of c.context.schedules) {
      if (!Number.isFinite(Date.parse(s.startsAt)) || !Number.isFinite(Date.parse(s.endsAt))) {
        errors.push(`Case ${c.id} has invalid schedule timestamps on ${s.id}`);
      }
    }
    for (const toolName of [
      ...(c.expectations.expectedToolsAny ?? []),
      ...(c.expectations.expectedToolsAll ?? []),
      ...(c.expectations.forbiddenTools ?? []),
    ]) {
      if (!knownTools.has(toolName)) {
        errors.push(`Case ${c.id} references unknown tool: ${toolName}`);
      }
    }
  }

  return errors;
}

async function runSingleCase(c: GoldenCase, adapter: LLMAdapter): Promise<CaseOutcome> {
  const memoryStore = new InMemoryAssistantMemoryStore();
  await memoryStore.save(`eval-${c.id}`, c.context.memory ?? emptyAssistantMemory());

  const start = Date.now();
  const res = await runAssistantChat(
    {
      userId: `eval-${c.id}`,
      message: c.userMessage,
      messages: c.conversation,
      context: {
        dayISO: c.context.dayISO,
        nowISO: c.context.nowISO,
        timezone: c.context.timezone,
        schedules: c.context.schedules,
        reviews: c.context.reviews,
      },
    },
    { adapter, memoryStore, timeoutMs: 25_000 },
  );
  const latencyMs = Date.now() - start;

  const reasons: string[] = [];
  const toolsSet = new Set(res.meta.toolsUsed);
  const exp = c.expectations;

  if (exp.expectedToolsAny && exp.expectedToolsAny.length > 0) {
    if (!exp.expectedToolsAny.some((t) => toolsSet.has(t))) {
      reasons.push(`expected any of [${exp.expectedToolsAny.join(', ')}], got [${res.meta.toolsUsed.join(', ')}]`);
    }
  }
  if (exp.expectedToolsAll) {
    for (const t of exp.expectedToolsAll) {
      if (!toolsSet.has(t)) {
        reasons.push(`missing required tool ${t}`);
      }
    }
  }
  if (exp.forbiddenTools) {
    for (const t of exp.forbiddenTools) {
      if (toolsSet.has(t)) {
        reasons.push(`used forbidden tool ${t}`);
      }
    }
  }
  if (exp.expectProposal === true && !res.proposal) {
    reasons.push('expected non-null proposal');
  }
  if (exp.expectProposal === false && res.proposal) {
    reasons.push('expected null proposal');
  }
  if (exp.expectConflictWarning === true && !res.meta.conflictWarning) {
    reasons.push('expected conflictWarning');
  }
  if (exp.expectNavigate !== undefined && res.navigate !== exp.expectNavigate) {
    reasons.push(`expected navigate=${String(exp.expectNavigate)}, got ${String(res.navigate)}`);
  }
  if (exp.mustMentionAny && exp.mustMentionAny.length > 0) {
    const lower = res.text.toLowerCase();
    if (!exp.mustMentionAny.some((kw) => lower.includes(kw.toLowerCase()))) {
      reasons.push(`text missing any of [${exp.mustMentionAny.join(', ')}]`);
    }
  }
  if (exp.mustNotMention) {
    for (const bad of exp.mustNotMention) {
      if (res.text.includes(bad)) {
        reasons.push(`text contained forbidden phrase "${bad}"`);
      }
    }
  }

  return {
    id: c.id,
    passed: reasons.length === 0,
    reasons,
    latencyMs,
    toolsUsed: res.meta.toolsUsed,
    stepsUsed: res.meta.stepsUsed,
  };
}

function resolveLiveAdapters(providerArg?: 'openai' | 'anthropic' | 'both'): LLMAdapter[] {
  const candidates: AssistantProvider[] =
    providerArg === 'both'
      ? ['openai', 'anthropic']
      : providerArg
        ? [providerArg]
        : [
            ...(process.env.OPENAI_API_KEY || process.env.ASSISTANT_LLM_API_KEY
              ? (['openai'] as const)
              : []),
            ...(process.env.ANTHROPIC_API_KEY ? (['anthropic'] as const) : []),
          ];

  const adapters: LLMAdapter[] = [];
  for (const p of candidates) {
    const adapter = resolveLLMAdapterFromEnv({
      ...process.env,
      ASSISTANT_LLM_PROVIDER: p,
    });
    if (adapter) adapters.push(adapter);
  }
  return adapters;
}

async function main() {
  const flags = parseFlags(process.argv.slice(2));
  const structErrors = validateGoldenCasesStructure(GOLDEN_CASES);
  if (structErrors.length > 0) {
    console.error('❌ Golden dataset validation errors:');
    for (const err of structErrors) console.error(' -', err);
    process.exitCode = 1;
    return;
  }

  let selected = GOLDEN_CASES;
  if (flags.caseId) {
    selected = selected.filter((c) => c.id === flags.caseId);
  }
  if (flags.limit) {
    selected = selected.slice(0, flags.limit);
  }

  const adapters = flags.dryRun ? [] : resolveLiveAdapters(flags.providerArg);
  const mode: EvalMode = flags.dryRun || (adapters.length === 0 && !flags.forceLive) ? 'dry-run' : 'live';

  if (mode === 'dry-run') {
    const categories = new Map<string, number>();
    for (const c of GOLDEN_CASES) {
      categories.set(c.category, (categories.get(c.category) ?? 0) + 1);
    }
    console.log(`✅ [dry-run] Validated ${GOLDEN_CASES.length} golden cases (selected=${selected.length}).`);
    console.log('   Category breakdown:', Object.fromEntries(categories.entries()));
    if (!flags.dryRun) {
      console.log('   ℹ️  No live API keys found; set OPENAI_API_KEY or ANTHROPIC_API_KEY for live evaluation.');
    }
    return;
  }

  if (adapters.length === 0) {
    console.error('❌ --live was specified, but no API key is configured for the requested provider.');
    process.exitCode = 1;
    return;
  }

  let anyFailed = false;
  for (const adapter of adapters) {
    console.log(`\n=== Running live eval: ${adapter.provider} / ${adapter.model} (${selected.length} cases) ===`);
    const outcomes: CaseOutcome[] = [];
    for (const c of selected) {
      try {
        const outcome = await runSingleCase(c, adapter);
        outcomes.push(outcome);
        const badge = outcome.passed ? 'PASS' : 'FAIL';
        console.log(
          `[${badge}] ${outcome.id} (${outcome.latencyMs}ms, steps=${outcome.stepsUsed}, tools=${outcome.toolsUsed.join(',') || 'none'})`,
        );
        if (!outcome.passed) {
          anyFailed = true;
          for (const r of outcome.reasons) console.log(`       -> ${r}`);
        }
      } catch (err) {
        anyFailed = true;
        const msg = err instanceof Error ? err.message : String(err);
        console.log(`[ERR ] ${c.id}: ${msg}`);
        outcomes.push({
          id: c.id,
          passed: false,
          reasons: [msg],
          latencyMs: 0,
          toolsUsed: [],
          stepsUsed: 0,
        });
      }
    }

    const passCount = outcomes.filter((o) => o.passed).length;
    const avgLatency =
      outcomes.length === 0
        ? 0
        : Math.round(outcomes.reduce((s, o) => s + o.latencyMs, 0) / outcomes.length);
    console.log(
      `Summary [${adapter.provider}/${adapter.model}]: ${passCount}/${outcomes.length} passed, avg latency=${avgLatency}ms`,
    );
  }

  if (anyFailed) {
    process.exitCode = 1;
  }
}

void main();
