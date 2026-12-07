import Anthropic from '@anthropic-ai/sdk';
import type {
  LLMAdapter,
  ReasoningEffort,
  RunAgentLoopInput,
  RunAgentLoopOutput,
  ToolCallRequest,
  ToolSpec,
} from './types.ts';

export type AnthropicContentBlockLike =
  | {
      type: 'text';
      text: string;
    }
  | {
      type: 'tool_use';
      id: string;
      name: string;
      input: unknown;
    }
  | {
      type: 'thinking';
      thinking: string;
      signature: string;
    }
  | {
      type: 'redacted_thinking';
      data: string;
    }
  | {
      type: string;
    };

export type AnthropicMessageLike = {
  id?: string;
  content: AnthropicContentBlockLike[];
  stop_reason?: string | null;
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
};

export interface AnthropicMessagesClientLike {
  messages: {
    create(
      params: Anthropic.MessageCreateParamsNonStreaming,
      options?: { signal?: AbortSignal },
    ): Promise<AnthropicMessageLike>;
  };
}

export type AnthropicAdapterOptions = {
  model: string;
  reasoningEffort?: ReasoningEffort;
  apiKey?: string;
  baseURL?: string;
  client?: AnthropicMessagesClientLike;
};

const MAX_TOKENS = 4096;
const MAX_STEPS_FALLBACK_TEXT =
  '요청하신 내용을 확인하는 데 단계 제한에 도달했어요. 지금까지 확인한 내용을 바탕으로 다시 구체적으로 질문해 주시면 이어서 도와드릴게요.';

function mapEffort(effort: ReasoningEffort): 'low' | 'medium' | 'high' {
  if (effort === 'medium' || effort === 'high') {
    return effort;
  }
  return 'low';
}

function mapTools(tools: ToolSpec[]): Anthropic.Tool[] {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    input_schema: {
      ...(tool.parametersJsonSchema ?? {}),
      type: 'object' as const,
    },
  }));
}

function extractToolUseCalls(content: AnthropicContentBlockLike[] | undefined): ToolCallRequest[] {
  if (!content) return [];
  const calls: ToolCallRequest[] = [];
  for (const block of content) {
    if (block.type === 'tool_use' && 'id' in block && 'name' in block) {
      const inputObj = 'input' in block ? block.input : {};
      calls.push({
        callId: block.id,
        name: block.name,
        argumentsJson: typeof inputObj === 'string' ? inputObj : JSON.stringify(inputObj ?? {}),
      });
    }
  }
  return calls;
}

function extractText(content: AnthropicContentBlockLike[] | undefined): string {
  if (!content) return '';
  const parts: string[] = [];
  for (const block of content) {
    if (block.type === 'text' && 'text' in block && typeof block.text === 'string') {
      if (block.text.length > 0) {
        parts.push(block.text);
      }
    }
  }
  return parts.join('\n').trim();
}

export class AnthropicMessagesAdapter implements LLMAdapter {
  readonly provider = 'anthropic' as const;
  readonly model: string;
  private readonly reasoningEffort: ReasoningEffort;
  private readonly client: AnthropicMessagesClientLike;

  constructor(options: AnthropicAdapterOptions) {
    this.model = options.model;
    this.reasoningEffort = options.reasoningEffort ?? 'low';
    this.client =
      options.client ??
      new Anthropic({
        apiKey: options.apiKey,
        ...(options.baseURL ? { baseURL: options.baseURL } : {}),
      });
  }

  async runAgentLoop(input: RunAgentLoopInput): Promise<RunAgentLoopOutput> {
    const maxSteps = Math.max(1, input.maxSteps);
    const tools = mapTools(input.tools);
    const mappedEffort = mapEffort(this.reasoningEffort);
    const toolCallsExecuted: string[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let hasInputTokens = false;
    let hasOutputTokens = false;

    const recordUsage = (response: AnthropicMessageLike) => {
      if (typeof response.usage?.input_tokens === 'number') {
        totalInputTokens += response.usage.input_tokens;
        hasInputTokens = true;
      }
      if (typeof response.usage?.output_tokens === 'number') {
        totalOutputTokens += response.usage.output_tokens;
        hasOutputTokens = true;
      }
    };

    const buildUsage = () =>
      hasInputTokens || hasOutputTokens
        ? {
            ...(hasInputTokens ? { inputTokens: totalInputTokens } : {}),
            ...(hasOutputTokens ? { outputTokens: totalOutputTokens } : {}),
          }
        : undefined;

    const messages: Anthropic.MessageParam[] = input.conversation.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    let stepsUsed = 0;

    for (let step = 0; step < maxSteps; step++) {
      stepsUsed += 1;
      const response = await this.client.messages.create(
        {
          model: this.model,
          max_tokens: MAX_TOKENS,
          system: input.systemPrompt,
          tools,
          output_config: { effort: mappedEffort },
          messages,
        },
        { signal: input.signal },
      );

      recordUsage(response);

      const calls = extractToolUseCalls(response.content);
      if (calls.length === 0) {
        return {
          text: extractText(response.content),
          provider: this.provider,
          model: this.model,
          stepsUsed,
          toolCallsExecuted,
          usage: buildUsage(),
        };
      }

      for (const call of calls) {
        toolCallsExecuted.push(call.name);
      }

      const toolResults = await input.executeTools(calls);

      // Preserve the full response.content array intact (including thinking / redacted_thinking blocks)
      messages.push({
        role: 'assistant',
        content: response.content as unknown as Anthropic.ContentBlockParam[],
      });

      const resultBlocks: Anthropic.ToolResultBlockParam[] = toolResults.map((result) => ({
        type: 'tool_result',
        tool_use_id: result.callId,
        content: result.outputJson,
        ...(result.isError ? { is_error: true } : {}),
      }));

      messages.push({
        role: 'user',
        content: resultBlocks,
      });
    }

    stepsUsed += 1;
    const finalResponse = await this.client.messages.create(
      {
        model: this.model,
        max_tokens: MAX_TOKENS,
        system: input.systemPrompt,
        ...(tools.length > 0 ? { tools, tool_choice: { type: 'none' as const } } : {}),
        output_config: { effort: mappedEffort },
        messages,
      },
      { signal: input.signal },
    );

    recordUsage(finalResponse);

    const finalText = extractText(finalResponse.content) || MAX_STEPS_FALLBACK_TEXT;

    return {
      text: finalText,
      provider: this.provider,
      model: this.model,
      stepsUsed,
      toolCallsExecuted,
      usage: buildUsage(),
    };
  }
}
