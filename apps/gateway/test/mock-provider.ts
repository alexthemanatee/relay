import {
  type InternalChatRequest,
  type Provider,
  type ProviderChatChunk,
  type ProviderChatResult,
  type RelayError,
} from '../src/providers/index.js';

export interface MockOptions {
  content?: string;
  chunks?: string[];
  /** If set, both chat() and chatStream() reject with this before any output. */
  failWith?: RelayError;
}

/** Deterministic in-memory provider for exercising the route without a network. */
export class MockProvider implements Provider {
  readonly id = 'mock';
  constructor(private readonly opts: MockOptions = {}) {}

  supports(): boolean {
    return true;
  }

  async chat(req: InternalChatRequest): Promise<ProviderChatResult> {
    if (this.opts.failWith) throw this.opts.failWith;
    return {
      content: this.opts.content ?? 'hello world',
      finishReason: 'stop',
      usage: { promptTokens: 5, completionTokens: 2 },
      model: req.model,
    };
  }

  async *chatStream(): AsyncIterable<ProviderChatChunk> {
    if (this.opts.failWith) throw this.opts.failWith;
    const chunks = this.opts.chunks ?? ['hello', ' ', 'world'];
    for (const delta of chunks) {
      yield { delta, finishReason: null };
    }
    yield { delta: '', finishReason: 'stop', usage: { promptTokens: 5, completionTokens: 2 } };
  }
}
