import { randomUUID } from 'node:crypto';
import { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import {
  ChatCompletionRequestSchema,
  type ChatCompletion,
  type ChatCompletionChunk,
  type FinishReason,
} from '@relay/shared';
import { type GatewayConfig } from '../config.js';
import {
  type InternalChatRequest,
  type Provider,
  RelayError,
  resolveProvider,
} from '../providers/index.js';

interface ChatRouteDeps {
  providers: Provider[];
  config: GatewayConfig;
}

/** Map Relay's error taxonomy onto an OpenAI-style error `type`. */
const ERROR_TYPE: Record<string, string> = {
  bad_request: 'invalid_request_error',
  auth: 'authentication_error',
  rate_limited: 'rate_limit_error',
  provider_down: 'api_error',
  timeout: 'timeout',
};

function errorBody(err: RelayError): { error: { message: string; type: string; code: null } } {
  return {
    error: { message: err.message, type: ERROR_TYPE[err.errorClass] ?? 'api_error', code: null },
  };
}

function toInternal(body: {
  model: string;
  messages: { role: 'system' | 'user' | 'assistant' | 'tool'; content: string; name?: string }[];
  temperature?: number;
  max_tokens?: number;
}): InternalChatRequest {
  return {
    model: body.model,
    messages: body.messages,
    temperature: body.temperature,
    maxTokens: body.max_tokens,
  };
}

export function registerChatRoutes(app: FastifyInstance, deps: ChatRouteDeps): void {
  app.post('/v1/chat/completions', async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = ChatCompletionRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: {
          message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
          type: 'invalid_request_error',
          code: null,
        },
      });
    }
    const body = parsed.data;

    let provider: Provider;
    try {
      provider = resolveProvider(deps.providers, body.model);
    } catch (err) {
      if (err instanceof RelayError) return reply.code(err.httpStatus).send(errorBody(err));
      throw err;
    }

    // One AbortController per request: fires on timeout budget OR client
    // disconnect, so an abandoned request stops costing us upstream tokens.
    // NOTE: listen on the *response* socket, not request.raw — the request
    // 'close' fires the instant the (small) body finishes uploading, which is
    // not a disconnect. The response closing early is the real hang-up signal.
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), deps.config.requestTimeoutMs);
    let settled = false;
    reply.raw.on('close', () => {
      if (!settled && !reply.raw.writableFinished) controller.abort();
    });
    const done = (): void => {
      settled = true;
      clearTimeout(timeout);
    };

    const ireq = toInternal(body);
    reply.header('x-relay-provider', provider.id);

    if (body.stream) {
      return streamResponse(request, reply, provider, ireq, controller.signal, done);
    }

    try {
      const result = await provider.chat(ireq, controller.signal);
      done();
      const payload: ChatCompletion = {
        id: `chatcmpl-${randomUUID()}`,
        object: 'chat.completion',
        created: Math.floor(Date.now() / 1000),
        model: result.model,
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: result.content },
            finish_reason: result.finishReason,
          },
        ],
        usage: {
          prompt_tokens: result.usage.promptTokens,
          completion_tokens: result.usage.completionTokens,
          total_tokens: result.usage.promptTokens + result.usage.completionTokens,
        },
      };
      return reply.send(payload);
    } catch (err) {
      done();
      const relayErr =
        err instanceof RelayError ? err : new RelayError('provider_down', 'upstream error', 502, err);
      return reply.code(relayErr.httpStatus).send(errorBody(relayErr));
    }
  });
}

async function streamResponse(
  request: FastifyRequest,
  reply: FastifyReply,
  provider: Provider,
  ireq: InternalChatRequest,
  signal: AbortSignal,
  done: () => void,
): Promise<void> {
  const iterator = provider.chatStream(ireq, signal)[Symbol.asyncIterator]();

  // Pull the first frame BEFORE committing headers, so a connection failure
  // surfaces as a proper HTTP error status instead of a 200 with an error body.
  let first: IteratorResult<{ delta: string; finishReason: FinishReason | null }>;
  try {
    first = await iterator.next();
  } catch (err) {
    done();
    const relayErr =
      err instanceof RelayError ? err : new RelayError('provider_down', 'upstream error', 502, err);
    await reply.code(relayErr.httpStatus).send(errorBody(relayErr));
    return;
  }

  reply.hijack();
  const raw = reply.raw;
  raw.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache',
    connection: 'keep-alive',
    'x-relay-provider': provider.id,
  });

  const id = `chatcmpl-${randomUUID()}`;
  const created = Math.floor(Date.now() / 1000);
  let firstFrame = true;

  const write = (delta: string, finishReason: FinishReason | null): void => {
    const frame: ChatCompletionChunk = {
      id,
      object: 'chat.completion.chunk',
      created,
      model: ireq.model,
      choices: [
        {
          index: 0,
          delta: {
            ...(firstFrame ? { role: 'assistant' as const } : {}),
            ...(delta ? { content: delta } : {}),
          },
          finish_reason: finishReason,
        },
      ],
    };
    firstFrame = false;
    raw.write(`data: ${JSON.stringify(frame)}\n\n`);
  };

  try {
    if (!first.done) write(first.value.delta, first.value.finishReason);
    for (;;) {
      const next = await iterator.next();
      if (next.done) break;
      write(next.value.delta, next.value.finishReason);
    }
    raw.write('data: [DONE]\n\n');
  } catch (err) {
    // Headers are already sent, so the only channel left is the body.
    const relayErr =
      err instanceof RelayError ? err : new RelayError('provider_down', 'upstream error', 502, err);
    raw.write(`data: ${JSON.stringify(errorBody(relayErr))}\n\n`);
  } finally {
    done();
    raw.end();
    request.log.info({ provider: provider.id, model: ireq.model }, 'stream completed');
  }
}
