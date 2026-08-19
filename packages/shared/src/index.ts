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

/** Payload returned by the gateway's `/healthz` probe. */
export const HealthResponseSchema = z.object({
  status: z.literal('ok'),
  service: z.literal('relay-gateway'),
  version: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
