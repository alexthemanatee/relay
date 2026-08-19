import Fastify, { type FastifyInstance } from 'fastify';
import { type HealthResponse } from '@relay/shared';
import { RELAY_VERSION } from './version.js';

export interface BuildServerOptions {
  logger?: boolean;
}

/**
 * Construct the Relay gateway as a Fastify instance without binding a port.
 * Kept as a factory so tests can drive it via `app.inject(...)` with no sockets.
 */
export function buildServer(opts: BuildServerOptions = {}): FastifyInstance {
  const app = Fastify({
    logger: opts.logger ?? false,
    // The gateway proxies opaque provider payloads; don't let Fastify's body
    // limit surprise us once real chat requests flow through in Phase 1.
    bodyLimit: 5 * 1024 * 1024,
  });

  app.get('/healthz', async (): Promise<HealthResponse> => {
    return { status: 'ok', service: 'relay-gateway', version: RELAY_VERSION };
  });

  return app;
}
