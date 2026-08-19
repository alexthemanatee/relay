# Relay — Design

> Living document. Sections fill in as phases land. This is the "engineering
> trade-offs" record reviewers actually read.

## What Relay is

An open-source, OpenAI-compatible **LLM gateway**: a single front door in front
of multiple model providers that adds routing with automatic failover,
observability (metrics, tracing, per-request cost), evals-as-CI-gate, and cost
controls (budgets, caching, PII redaction).

**Core design decision:** Relay speaks the OpenAI chat-completions API shape, so
any OpenAI SDK client adopts it by changing one `baseURL`. See
[ADR-001](./adr/001-openai-compatible-surface.md).

## Architecture (target)

```
Client apps ──► Relay Gateway (TS/Fastify) ──► OpenAI / Anthropic / Ollama
  (OpenAI SDK)   auth · budgets · router+fallback
                 middleware: cache · redact · ratelimit
                        │ request logs        │ metrics
                        ▼                      ▼
                  SQLite/Postgres        /metrics (Prometheus)
                        │                      │
                        ▼                      ▼
                  Dashboard              Grafana (optional)

Python eval CLI ──► runs prompt suites through the gateway ──► CI regression gate
```

## Component boundaries

- `apps/gateway` — TypeScript Fastify service; the proxy + platform primitives.
- `packages/shared` — Zod schemas / types shared across the workspace (the
  OpenAI-shaped request contract lives here).
- `evals/` — Python (uv + Typer) eval harness; dogfoods the gateway for
  LLM-as-judge scoring.

## Status

**Phase 0 (done):** monorepo skeleton, CI green on both languages, gateway
serves `/healthz`, ADR-001 written.

Next: Phase 1 — single-provider proxy (`POST /v1/chat/completions`), Ollama
first, streaming from day one.

## Scaling path

_To be written in Phase 6 — what breaks first (SQLite writes → Postgres;
in-memory rate limits/cache → Redis; single process → horizontal pods and what
that does to circuit-breaker state) and at what rough traffic level._
