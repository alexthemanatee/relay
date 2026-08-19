import { describe, expect, it } from 'vitest';
import { buildServer } from '../src/server.js';

// Opt-in: set OLLAMA_IT=1 with the daemon running and llama3.2 pulled.
// CI leaves it unset, so this suite is skipped there.
const runIt = process.env.OLLAMA_IT === '1';
const model = process.env.OLLAMA_IT_MODEL ?? 'llama3.2';

describe.skipIf(!runIt)('integration: live Ollama', () => {
  it('returns a non-streamed completion with real token usage', async () => {
    const app = buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/chat/completions',
      payload: {
        model,
        messages: [{ role: 'user', content: 'Reply with exactly: relay online' }],
      },
    });

    expect(res.statusCode).toBe(200);
    const json = res.json();
    expect(json.choices[0].message.content.length).toBeGreaterThan(0);
    expect(json.usage.total_tokens).toBeGreaterThan(0);
    await app.close();
  }, 60_000);

  it('streams SSE frames from a real model', async () => {
    const app = buildServer();
    const res = await app.inject({
      method: 'POST',
      url: '/v1/chat/completions',
      payload: {
        model,
        messages: [{ role: 'user', content: 'Count: one two three' }],
        stream: true,
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.payload).toContain('data: ');
    expect(res.payload.trimEnd().endsWith('data: [DONE]')).toBe(true);
    await app.close();
  }, 60_000);
});
