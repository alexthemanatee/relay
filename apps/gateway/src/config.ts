/** Runtime configuration, read once from the environment. */
export interface GatewayConfig {
  port: number;
  host: string;
  ollamaBaseUrl: string;
  /** Per-request upstream timeout budget, in milliseconds. */
  requestTimeoutMs: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): GatewayConfig {
  return {
    port: Number(env.PORT ?? 3000),
    host: env.HOST ?? '0.0.0.0',
    ollamaBaseUrl: env.OLLAMA_BASE_URL ?? 'http://localhost:11434',
    requestTimeoutMs: Number(env.REQUEST_TIMEOUT_MS ?? 60_000),
  };
}
