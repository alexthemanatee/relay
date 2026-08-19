# Relay

**An open-source, OpenAI-compatible LLM gateway with built-in observability, evals, and cost controls.**

Point any OpenAI SDK client at Relay by changing one `baseURL`. Relay adds
multi-provider routing with automatic failover, Prometheus/OpenTelemetry
observability with per-request cost attribution, budgets and caching, and a
Python eval harness wired into CI as a regression gate.

> **Status: early — Phase 0 (skeleton).** The monorepo, CI on both languages,
> and a `/healthz` gateway are in place. The proxy, providers, observability,
> and evals land phase by phase. This README describes the target; the
> [**Roadmap**](#roadmap) marks what actually works today. Nothing here is
> claimed to work before it does.

## Why

Application teams shouldn't hard-code a provider SDK, re-implement retries and
cost tracking, or lose observability every time they call a model. A gateway
that speaks the OpenAI shape lets teams code against capability aliases
(`smart`, `fast`, `cheap`) while the platform swaps providers underneath — no
client redeploy. That's the platform-primitives problem Relay explores.

## Quickstart

Requires Node 22 and [pnpm](https://pnpm.io) 9.

```bash
pnpm install
pnpm build
pnpm dev        # gateway on http://localhost:3000
```

With [Ollama](https://ollama.com) running locally (`ollama pull llama3.2`), send
an OpenAI-shaped chat request — no API key, fully local:

```bash
curl http://localhost:3000/v1/chat/completions \
  -H 'content-type: application/json' \
  -d '{"model":"llama3.2","messages":[{"role":"user","content":"hello"}]}'
```

Add `"stream": true` for token-by-token SSE. Any OpenAI SDK works with one line
changed:

```ts
import OpenAI from 'openai';
const client = new OpenAI({ baseURL: 'http://localhost:3000/v1', apiKey: 'relay-dev' });
const stream = await client.chat.completions.create({
  model: 'llama3.2',
  messages: [{ role: 'user', content: 'hello' }],
  stream: true,
});
```

> Providers with fallback routing (OpenAI, Anthropic) and capability aliases
> (`smart`/`fast`/`cheap`) arrive in Phase 2.

## Repo layout

```
relay/
├── apps/gateway/       # TypeScript + Fastify gateway
├── packages/shared/    # Zod schemas / shared types (the OpenAI-shaped contract)
├── evals/              # Python (uv + Typer) eval harness
├── docs/
│   ├── design.md       # architecture + trade-offs
│   └── adr/            # Architecture Decision Records
└── .github/workflows/  # CI: lint · typecheck · test (TS) + ruff · pytest (Py)
```

## Design decisions & trade-offs

Reviewers can't see trade-off thinking in code — they see it in short decision
records. Each ADR follows *Context → Options → Decision → Consequences*.

- [**ADR-001 — OpenAI-compatible surface**](docs/adr/001-openai-compatible-surface.md):
  speak the OpenAI chat-completions shape so adoption costs one `baseURL` change,
  accepting that we own the provider-translation layer.

More ADRs (exact-match caching, SQLite-default storage, retry/fallback policy,
log-bodies-off-by-default) arrive with the phases that motivate them. See
[`docs/design.md`](docs/design.md) for the full architecture and scaling path.

## Roadmap

Built in phases so the project is coherent and demoable at every stop.

- [x] **Phase 0** — monorepo skeleton, CI green, `/healthz`, ADR-001
- [x] **Phase 1** — OpenAI-compatible proxy (`/v1/chat/completions`), Ollama provider, SSE streaming, timeout + client-disconnect cancellation
- [ ] **Phase 2** — multi-provider routing, fallback chains, retries, circuit breaker
- [ ] **Phase 3** — request log, `/metrics`, OTel tracing, cost dashboard
- [ ] **Phase 4** — Python eval harness + CI regression gate
- [ ] **Phase 5** — API keys, budgets, PII redaction, exact-match cache
- [ ] **Phase 6** — load-test numbers, scaling doc, runbook, graceful shutdown

## Prior art

[LiteLLM](https://github.com/BerriAI/litellm),
[OpenRouter](https://openrouter.ai), and [Helicone](https://helicone.ai) solve
overlapping problems in production. Relay deliberately **builds the platform
primitives from scratch** (rather than wrapping them) to make the routing,
observability, and evals-as-CI-gate design explicit and legible — it's a
learning/portfolio project, not a drop-in replacement.

## License

[MIT](LICENSE)
