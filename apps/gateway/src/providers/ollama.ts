import { type FinishReason } from '@relay/shared';
import {
  type InternalChatRequest,
  type Provider,
  type ProviderChatChunk,
  type ProviderChatResult,
  RelayError,
} from './types.js';

interface OllamaMessage {
  role: string;
  content: string;
}

interface OllamaChatResponse {
  message?: OllamaMessage;
  done: boolean;
  done_reason?: string;
  prompt_eval_count?: number;
  eval_count?: number;
}

/** Map Ollama's `done_reason` onto Relay's finish-reason taxonomy. */
function mapFinishReason(reason: string | undefined): FinishReason {
  switch (reason) {
    case 'length':
      return 'length';
    case 'stop':
    case undefined:
      return 'stop';
    default:
      return 'stop';
  }
}

export interface OllamaProviderOptions {
  baseUrl?: string;
}

/**
 * Ollama runs open-weight models locally and already speaks a near-OpenAI
 * shape, so this adapter is thin — the interesting translation work lands with
 * the Anthropic provider in Phase 2.
 *
 * NOTE: `supports()` is a catch-all in Phase 1 because Ollama is the only
 * provider. Phase 2 replaces this with config-driven model routing.
 */
export class OllamaProvider implements Provider {
  readonly id = 'ollama';
  private readonly baseUrl: string;

  constructor(opts: OllamaProviderOptions = {}) {
    this.baseUrl = (opts.baseUrl ?? 'http://localhost:11434').replace(/\/$/, '');
  }

  supports(_model: string): boolean {
    return true;
  }

  private buildBody(req: InternalChatRequest, stream: boolean): string {
    const options: Record<string, number> = {};
    if (req.temperature !== undefined) options.temperature = req.temperature;
    if (req.maxTokens !== undefined) options.num_predict = req.maxTokens;
    return JSON.stringify({
      model: req.model,
      messages: req.messages.map((m) => ({ role: m.role, content: m.content })),
      stream,
      ...(Object.keys(options).length > 0 ? { options } : {}),
    });
  }

  private async post(body: string, signal: AbortSignal): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
        signal,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new RelayError('timeout', 'ollama request aborted', 504, err);
      }
      // Connection refused / DNS / socket reset — the daemon is unreachable.
      throw new RelayError('provider_down', 'cannot reach ollama', 502, err);
    }

    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      // 404 here means "model not pulled" — a client-fixable request error.
      if (res.status === 404) {
        throw new RelayError('bad_request', `ollama: ${detail || 'model not found'}`, 400);
      }
      if (res.status === 429) {
        throw new RelayError('rate_limited', 'ollama rate limited', 429);
      }
      const cls = res.status >= 500 ? 'provider_down' : 'bad_request';
      const status = res.status >= 500 ? 502 : 400;
      throw new RelayError(cls, `ollama http ${res.status}: ${detail}`, status);
    }
    return res;
  }

  async chat(req: InternalChatRequest, signal: AbortSignal): Promise<ProviderChatResult> {
    const res = await this.post(this.buildBody(req, false), signal);
    const data = (await res.json()) as OllamaChatResponse;
    return {
      content: data.message?.content ?? '',
      finishReason: mapFinishReason(data.done_reason),
      usage: {
        promptTokens: data.prompt_eval_count ?? 0,
        completionTokens: data.eval_count ?? 0,
      },
      model: req.model,
    };
  }

  async *chatStream(
    req: InternalChatRequest,
    signal: AbortSignal,
  ): AsyncIterable<ProviderChatChunk> {
    const res = await this.post(this.buildBody(req, true), signal);
    if (!res.body) {
      throw new RelayError('provider_down', 'ollama returned no stream body', 502);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Ollama streams newline-delimited JSON, one object per line.
        let newline: number;
        while ((newline = buffer.indexOf('\n')) !== -1) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (!line) continue;

          const obj = JSON.parse(line) as OllamaChatResponse;
          const delta = obj.message?.content ?? '';
          if (obj.done) {
            yield {
              delta,
              finishReason: mapFinishReason(obj.done_reason),
              usage: {
                promptTokens: obj.prompt_eval_count ?? 0,
                completionTokens: obj.eval_count ?? 0,
              },
            };
          } else if (delta) {
            yield { delta, finishReason: null };
          }
        }
      }
    } finally {
      // Client disconnect aborts the upstream fetch; releasing the reader here
      // guarantees the socket is freed even on early break.
      reader.releaseLock();
    }
  }
}
