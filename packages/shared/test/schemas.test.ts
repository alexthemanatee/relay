import { describe, expect, it } from 'vitest';
import {
  ChatCompletionRequestSchema,
  HealthResponseSchema,
} from '../src/index.js';

describe('ChatCompletionRequestSchema', () => {
  it('accepts a minimal valid request', () => {
    const parsed = ChatCompletionRequestSchema.safeParse({
      model: 'smart',
      messages: [{ role: 'user', content: 'hello' }],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects an empty messages array', () => {
    const parsed = ChatCompletionRequestSchema.safeParse({
      model: 'smart',
      messages: [],
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects temperature outside [0, 2]', () => {
    const parsed = ChatCompletionRequestSchema.safeParse({
      model: 'smart',
      messages: [{ role: 'user', content: 'hi' }],
      temperature: 3,
    });
    expect(parsed.success).toBe(false);
  });
});

describe('HealthResponseSchema', () => {
  it('accepts the gateway health payload', () => {
    const parsed = HealthResponseSchema.safeParse({
      status: 'ok',
      service: 'relay-gateway',
      version: '0.1.0',
    });
    expect(parsed.success).toBe(true);
  });
});
