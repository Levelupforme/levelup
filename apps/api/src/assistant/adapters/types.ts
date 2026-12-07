export type ReasoningEffort = 'none' | 'low' | 'medium' | 'high';

export type ToolSpec = {
  name: string;
  description: string;
  parametersJsonSchema: Record<string, unknown>;
};

export type ToolCallRequest = {
  callId: string;
  name: string;
  argumentsJson: string;
};

export type ToolCallResult = {
  callId: string;
  name: string;
  outputJson: string;
  isError?: boolean;
};

export type ConversationMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type RunAgentLoopInput = {
  systemPrompt: string;
  conversation: ConversationMessage[];
  tools: ToolSpec[];
  maxSteps: number;
  signal?: AbortSignal;
  executeTools: (calls: ToolCallRequest[]) => Promise<ToolCallResult[]>;
};

export type RunAgentLoopOutput = {
  text: string;
  provider: 'openai' | 'anthropic';
  model: string;
  stepsUsed: number;
  toolCallsExecuted: string[];
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
};

export interface LLMAdapter {
  readonly provider: 'openai' | 'anthropic';
  readonly model: string;
  runAgentLoop(input: RunAgentLoopInput): Promise<RunAgentLoopOutput>;
}
