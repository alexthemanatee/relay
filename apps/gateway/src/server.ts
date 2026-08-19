import Fastify, { type FastifyInstance } from 'fastify';
import { type HealthResponse } from '@relay/shared';
import { type GatewayConfig, loadConfig } from './config.js';
import { buildProviders, type Provider } from './providers/index.js';
import { registerChatRoutes } from './routes/chat.js';
import { RELAY_VERSION } from './version.js';

export interface BuildServerOptions {
  logger?: boolean;
  config?: GatewayConfig;
  /** Override the provider set — used by tests to inject mocks. */
  providers?: Provider[];
}

/**
 * Construct the Relay gateway as a Fastify instance without binding a port.
 * Kept as a factory so tests can drive it via `app.inject(...)` with no sockets.
 */
export function buildServer(opts: BuildServerOptions = {}): FastifyInstance {
  const config = opts.config ?? loadConfig();
  const app = Fastify({
    logger: opts.logger ?? false,
    // The gateway proxies opaque provider payloads; don't let Fastify's body
    // limit surprise us once real chat requests flow through.
    bodyLimit: 5 * 1024 * 1024,
  });

  app.get('/healthz', async (): Promise<HealthResponse> => {
    return { status: 'ok', service: 'relay-gateway', version: RELAY_VERSION };
  });

  registerChatRoutes(app, { providers: opts.providers ?? buildProviders(config), config });

  return app;
}
