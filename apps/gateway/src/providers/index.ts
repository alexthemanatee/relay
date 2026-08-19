import { type GatewayConfig } from '../config.js';
import { OllamaProvider } from './ollama.js';
import { type Provider, RelayError } from './types.js';

export * from './types.js';

/**
 * The provider registry. Phase 1 registers only Ollama; Phase 2 adds OpenAI and
 * Anthropic plus a config-driven router with fallback chains. For now,
 * resolution is "first provider that supports the model wins".
 */
export function buildProviders(config: GatewayConfig): Provider[] {
  return [new OllamaProvider({ baseUrl: config.ollamaBaseUrl })];
}

export function resolveProvider(providers: Provider[], model: string): Provider {
  const provider = providers.find((p) => p.supports(model));
  if (!provider) {
    throw new RelayError('bad_request', `no provider serves model "${model}"`, 400);
  }
  return provider;
}
