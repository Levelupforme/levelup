import OpenAI from 'openai';
import type {
  LLMAdapter,
  ReasoningEffort,
  RunAgentLoopInput,
  RunAgentLoopOutput,
  ToolCallRequest,
  ToolSpec,
} from './types.ts';

export type OpenAIOutputItemLike =
  | {
      type: 'function_call';
      call_id: string;
      name: string;
      arguments: string;
      id?: string;
    }
  | {
      type: 'message';
      content: Array<{
        type: string;
        text?: string;
      }>;
    }
  | {
      type: string;
    };

export type OpenAIResponsesResultLike = {
  id: string;
  output_text?: string;
  output: OpenAIOutputItemLike[];
  usage?: {
    input_tokens?: number;
    output_tokens?: number;
  };
};

export interface OpenAIResponsesClientLike {
  responses: {
    create(
      params: OpenAI.Responses.ResponseCreateParamsNonStreaming,
      options?: { signal?: AbortSignal },
    ): Promise<OpenAIResponsesResultLike>;
  };
}

export type OpenAIAdapterOptions = {
  model: string;
  reasoningEffort?: ReasoningEffort;
  apiKey?: string;
  baseURL?: string;
  client?: OpenAIResponsesClientLike;
};

const MAX_STEPS_FALLBACK_TEXT =
  '요청하신 내용을 확인하는 데 단계 제한에 도달했어요. 지금까지 확인한 내용을 바탕으로 다시 구체적으로 질문해 주시면 이어서 도와드릴게요.';

function mapTools(tools: ToolSpec[]): OpenAI.Responses.FunctionTool[] {
  return tools.map((tool) => ({
    type: 'function',
    name: tool.name,
    description: tool.description,
    parameters: tool.parametersJsonSchema,
    strict: false,
  }));
}

function extractFunctionCalls(output: OpenAIOutputItemLike[] | undefined): ToolCallRequest[] {
  if (!output) return [];
  const calls: ToolCallRequest[] = [];
  for (const item of output) {
    if (item.type === 'function_call' && 'call_id' in item && 'name' in item) {
      calls.push({
        callId: item.call_id,
        name: item.name,
        argumentsJson:
          typeof item.arguments === 'string'
            ? item.arguments
            : JSON.stringify(item.arguments ?? {}),
      });
    }
  }
  return calls;
}

function extractResponseText(response: OpenAIResponsesResultLike): string {
  if (typeof response.output_text === 'string' && response.output_text.trim().length > 0) {
    return response.output_text.trim();
  }

  const messages: string[] = [];
  for (const item of response.output ?? []) {
    if (item.type === 'message' && 'content' in item && Array.isArray(item.content)) {
      const parts: string[] = [];
      for (const part of item.content) {
        if (part.type === 'output_text' && typeof part.text === 'string' && part.text.length > 0) {
          parts.push(part.text);
        }
      }
      const joined = parts.join('').trim();
      if (joined) {
        messages.push(joined);
      }
    }
  }
  return messages.join('\n').trim();
}

export class OpenAIResponsesAdapter implements LLMAdapter {
  readonly provider = 'openai' as const;
  readonly model: string;
  private readonly reasoningEffort: ReasoningEffort;
  private readonly client: OpenAIResponsesClientLike;

  constructor(options: OpenAIAdapterOptions) {
    this.model = options.model;
    this.reasoningEffort = options.reasoningEffort ?? 'low';
    this.client =
      options.client ??
      new OpenAI({
        apiKey: options.apiKey,
        ...(options.baseURL ? { baseURL: options.baseURL } : {}),
      });
  }

  async runAgentLoop(input: RunAgentLoopInput): Promise<RunAgentLoopOutput> {
    const maxSteps = Math.max(1, input.maxSteps);
    const tools = mapTools(input.tools);
    const toolCallsExecuted: string[] = [];
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let hasInputTokens = false;
    let hasOutputTokens = false;

    const recordUsage = (response: OpenAIResponsesResultLike) => {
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

    let stepsUsed = 0;
    let previousResponseId: string | undefined;
    let nextInput: OpenAI.Responses.ResponseInput = input.conversation.map((msg) => ({
      role: msg.role,
      content: msg.content,
    }));

    for (let step = 0; step < maxSteps; step++) {
      stepsUsed += 1;
      const response = await this.client.responses.create(
        {
          model: this.model,
          instructions: input.systemPrompt,
          ...(previousResponseId ? { previous_response_id: previousResponseId } : {}),
          input: nextInput,
          tools,
          parallel_tool_calls: true,
          reasoning: { effort: this.reasoningEffort },
        },
        { signal: input.signal },
      );

      recordUsage(response);

      const calls = extractFunctionCalls(response.output);
      if (calls.length === 0) {
        return {
          text: extractResponseText(response),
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
      previousResponseId = response.id;
      nextInput = toolResults.map((result) => ({
        type: 'function_call_output' as const,
        call_id: result.callId,
        output: result.outputJson,
      }));
    }

    stepsUsed += 1;
    const finalResponse = await this.client.responses.create(
      {
        model: this.model,
        instructions: input.systemPrompt,
        ...(previousResponseId ? { previous_response_id: previousResponseId } : {}),
        input: nextInput,
        tools,
        tool_choice: 'none',
        reasoning: { effort: this.reasoningEffort },
      },
      { signal: input.signal },
    );

    recordUsage(finalResponse);

    const finalText = extractResponseText(finalResponse) || MAX_STEPS_FALLBACK_TEXT;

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
