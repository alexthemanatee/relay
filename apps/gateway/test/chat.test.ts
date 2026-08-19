import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/server.js';
import { RelayError } from '../src/providers/index.js';
import { MockProvider } from './mock-provider.js';

function makeApp(provider = new MockProvider()) {
  return buildServer({ providers: [provider] });
}

const body = (extra: Record<string, unknown> = {}) => ({
  model: 'smart',
  messages: [{ role: 'user', content: 'hi' }],
  ...extra,
});

describe('POST /v1/chat/completions (non-streaming)', () => {
  it('returns an OpenAI-shaped completion with usage', async () => {
    const app = makeApp(new MockProvider({ content: 'pong' }));
    const res = await app.inject({ method: 'POST', url: '/v1/chat/completions', payload: body() });

    expect(res.statusCode).toBe(200);
    expect(res.headers['x-relay-provider']).toBe('mock');
    const json = res.json();
    expect(json.object).toBe('chat.completion');
    expect(json.choices[0].message).toEqual({ role: 'assistant', content: 'pong' });
    expect(json.choices[0].finish_reason).toBe('stop');
    expect(json.usage).toEqual({ prompt_tokens: 5, completion_tokens: 2, total_tokens: 7 });
    await app.close();
  });

  it('rejects an invalid body with a 400 error envelope', async () => {
    const app = makeApp();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/chat/completions',
      payload: { model: 'smart', messages: [] },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.type).toBe('invalid_request_error');
    await app.close();
  });

  it('maps a provider failure onto the right HTTP status', async () => {
    const app = makeApp(
      new MockProvider({ failWith: new RelayError('provider_down', 'boom', 502) }),
    );
    const res = await app.inject({ method: 'POST', url: '/v1/chat/completions', payload: body() });
    expect(res.statusCode).toBe(502);
    expect(res.json().error.type).toBe('api_error');
    await app.close();
  });
});

describe('POST /v1/chat/completions (streaming)', () => {
  it('emits OpenAI SSE frames terminated by [DONE]', async () => {
    const app = makeApp(new MockProvider({ chunks: ['he', 'llo'] }));
    const res = await app.inject({
      method: 'POST',
      url: '/v1/chat/completions',
      payload: body({ stream: true }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');

    const frames = res.payload
      .split('\n\n')
      .filter((l) => l.startsWith('data: '))
      .map((l) => l.slice(6));

    expect(frames.at(-1)).toBe('[DONE]');

    const dataFrames = frames.slice(0, -1).map((f) => JSON.parse(f));
    // First frame carries the assistant role.
    expect(dataFrames[0].choices[0].delta.role).toBe('assistant');
    const text = dataFrames.map((f) => f.choices[0].delta.content ?? '').join('');
    expect(text).toBe('hello');
    // Terminal data frame carries the finish reason.
    expect(dataFrames.at(-1).choices[0].finish_reason).toBe('stop');
    await app.close();
  });

  it('surfaces a pre-stream connection failure as an HTTP error, not a 200', async () => {
    const app = makeApp(
      new MockProvider({ failWith: new RelayError('provider_down', 'cannot reach', 502) }),
    );
    const res = await app.inject({
      method: 'POST',
      url: '/v1/chat/completions',
      payload: body({ stream: true }),
    });
    expect(res.statusCode).toBe(502);
    expect(res.json().error.type).toBe('api_error');
    await app.close();
  });
});
