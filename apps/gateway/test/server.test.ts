import { describe, expect, it } from 'vitest';
import { HealthResponseSchema } from '@relay/shared';
import { buildServer } from '../src/server.js';

describe('GET /healthz', () => {
  it('returns an ok status matching the shared schema', async () => {
    const app = buildServer();
    const res = await app.inject({ method: 'GET', url: '/healthz' });

    expect(res.statusCode).toBe(200);
    const parsed = HealthResponseSchema.safeParse(res.json());
    expect(parsed.success).toBe(true);
    expect(parsed.data?.status).toBe('ok');

    await app.close();
  });

  it('404s an unknown route', async () => {
    const app = buildServer();
    const res = await app.inject({ method: 'GET', url: '/nope' });
    expect(res.statusCode).toBe(404);
    await app.close();
  });
});
