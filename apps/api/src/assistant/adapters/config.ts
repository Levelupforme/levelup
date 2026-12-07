import type { ReasoningEffort } from './types.ts';

export type AssistantProvider = 'openai' | 'anthropic';

export type ResolvedLLMConfig = {
  provider: AssistantProvider;
  apiKey: string;
  model: string;
  baseURL?: string;
  reasoningEffort: ReasoningEffort;
};

const DEFAULT_OPENAI_MODEL = 'gpt-6.1-terra';
const DEFAULT_ANTHROPIC_MODEL = 'claude-sonnet-5-5';

function parseReasoningEffort(raw: string | undefined): ReasoningEffort {
  const normalized = (raw ?? '').trim().toLowerCase();
  if (
    normalized === 'none' ||
    normalized === 'low' ||
    normalized === 'medium' ||
    normalized === 'high'
  ) {
    return normalized;
  }
  return 'low';
}

function resolveProvider(env: NodeJS.ProcessEnv): AssistantProvider {
  const explicit = (env.ASSISTANT_LLM_PROVIDER ?? '').trim().toLowerCase();
  if (explicit === 'openai' || explicit === 'anthropic') {
    return explicit;
  }

  const openaiKey = (env.OPENAI_API_KEY ?? '').trim();
  const sharedKey = (env.ASSISTANT_LLM_API_KEY ?? '').trim();
  if (openaiKey || sharedKey) {
    return 'openai';
  }

  const anthropicKey = (env.ANTHROPIC_API_KEY ?? '').trim();
  if (anthropicKey) {
    return 'anthropic';
  }

  return 'openai';
}

export function resolveLLMConfig(env: NodeJS.ProcessEnv = process.env): ResolvedLLMConfig | null {
  const provider = resolveProvider(env);
  const sharedKey = (env.ASSISTANT_LLM_API_KEY ?? '').trim();

  const apiKey =
    provider === 'openai'
      ? (env.OPENAI_API_KEY ?? '').trim() || sharedKey
      : (env.ANTHROPIC_API_KEY ?? '').trim() || sharedKey;

  if (!apiKey) {
    return null;
  }

  const model =
    (env.ASSISTANT_LLM_MODEL ?? '').trim() ||
    (provider === 'openai' ? DEFAULT_OPENAI_MODEL : DEFAULT_ANTHROPIC_MODEL);

  const rawBaseURL =
    (env.ASSISTANT_LLM_BASE_URL ?? '').trim() ||
    (provider === 'openai'
      ? (env.OPENAI_BASE_URL ?? '').trim()
      : (env.ANTHROPIC_BASE_URL ?? '').trim());

  const baseURL = rawBaseURL || undefined;
  const reasoningEffort = parseReasoningEffort(env.ASSISTANT_REASONING_EFFORT);

  return {
    provider,
    apiKey,
    model,
    baseURL,
    reasoningEffort,
  };
}
