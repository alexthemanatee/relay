import { type ChatMessage, type FinishReason } from '@relay/shared';

/**
 * Small, provider-agnostic error taxonomy. Every provider maps its native
 * failures onto one of these classes so the router (Phase 2) can decide what is
 * retryable without knowing provider specifics.
 */
export type ErrorClass =
  | 'rate_limited'
  | 'auth'
  | 'bad_request'
  | 'provider_down'
  | 'timeout';

/** Which error classes are safe to retry / fail over on (used in Phase 2). */
export const RETRYABLE: ReadonlySet<ErrorClass> = new Set<ErrorClass>([
  'rate_limited',
  'provider_down',
  'timeout',
]);

export class RelayError extends Error {
  constructor(
    readonly errorClass: ErrorClass,
    message: string,
    /** HTTP status to surface to the client, when known. */
    readonly httpStatus: number,
    cause?: unknown,
  ) {
    super(message, { cause });
    this.name = 'RelayError';
  }

  get retryable(): boolean {
    return RETRYABLE.has(this.errorClass);
  }
}

/** Relay's single internal request shape, normalized from the OpenAI body. */
export interface InternalChatRequest {
  /** The provider-native model name to call. */
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
}

/** Normalized non-streamed result from a provider. */
export interface ProviderChatResult {
  content: string;
  finishReason: FinishReason;
  usage: TokenUsage;
  /** The model that actually served the request. */
  model: string;
}

/** One normalized streamed increment from a provider. */
export interface ProviderChatChunk {
  /** Incremental text for this frame (may be empty on the terminal frame). */
  delta: string;
  finishReason: FinishReason | null;
  /** Providers report usage on the final frame; undefined otherwise. */
  usage?: TokenUsage;
}

/**
 * The abstraction every backend implements. Keeping streaming (`chatStream`)
 * first-class from Phase 1 means later middleware (logging, cost, cancellation)
 * only ever has to reason about async iterables — never "value vs stream".
 */
export interface Provider {
  readonly id: string;
  /** Whether this provider can serve the given (already-resolved) model. */
  supports(model: string): boolean;
  chat(req: InternalChatRequest, signal: AbortSignal): Promise<ProviderChatResult>;
  chatStream(
    req: InternalChatRequest,
    signal: AbortSignal,
  ): AsyncIterable<ProviderChatChunk>;
}
