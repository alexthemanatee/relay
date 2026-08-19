import { z } from 'zod';

/** Relay speaks the OpenAI chat-completions API shape on its front door. */
export const ChatMessageSchema = z.object({
  role: z.enum(['system', 'user', 'assistant', 'tool']),
  content: z.string(),
  name: z.string().optional(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

/**
 * Subset of the OpenAI `POST /v1/chat/completions` request body that Relay
 * validates at the edge. Extended in later phases (tools, response_format…).
 */
export const ChatCompletionRequestSchema = z.object({
  model: z.string().min(1),
  messages: z.array(ChatMessageSchema).min(1),
  temperature: z.number().min(0).max(2).optional(),
  max_tokens: z.number().int().positive().optional(),
  stream: z.boolean().optional(),
});
export type ChatCompletionRequest = z.infer<typeof ChatCompletionRequestSchema>;

/** Why generation stopped. Mapped from each provider's native reason. */
export type FinishReason = 'stop' | 'length' | 'content_filter' | 'tool_calls';

/** OpenAI-shaped token accounting returned on non-streamed responses. */
export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

/** One choice in a non-streamed `chat.completion` response. */
export interface ChatCompletionChoice {
  index: number;
  message: { role: 'assistant'; content: string };
  finish_reason: FinishReason;
}

/** OpenAI-compatible non-streamed response body. */
export interface ChatCompletion {
  id: string;
  object: 'chat.completion';
  created: number;
  model: string;
  choices: ChatCompletionChoice[];
  usage: Usage;
}

/** One SSE frame of a streamed `chat.completion.chunk` response. */
export interface ChatCompletionChunk {
  id: string;
  object: 'chat.completion.chunk';
  created: number;
  model: string;
  choices: {
    index: number;
    delta: { role?: 'assistant'; content?: string };
    finish_reason: FinishReason | null;
  }[];
}

/** Payload returned by the gateway's `/healthz` probe. */
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('relay-gateway'),
  version: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
