# ADR-001: OpenAI-compatible surface

- **Status:** Accepted
- **Date:** 2026-08-19

## Context

Relay is an LLM gateway that sits between application code and one or more model
providers (OpenAI, Anthropic, Ollama). The single most consequential decision is
the shape of its **front door** — the API that client applications call. That
choice determines adoption cost, how much translation logic we own, and how
leaky the abstraction is.

This decision is made *before* any routing code, because it constrains
everything downstream (request validation, streaming, response metadata).

## Options considered

1. **Speak the OpenAI `POST /v1/chat/completions` shape.**
   Any OpenAI SDK — official or third-party — points at Relay by changing one
   `baseURL`. Zero client code changes, zero new SDK to learn.
   - _Pro:_ Effectively zero adoption friction; huge existing client ecosystem;
     the de-facto interop standard other tools already target.
   - _Con:_ We inherit OpenAI's quirks and must translate every non-OpenAI
     provider into and out of this shape (the Anthropic impedance mismatch is
     real — system prompts, tool-call formats). The abstraction can leak.

2. **Design a custom, cleaner Relay API.**
   - _Pro:_ No impedance mismatch to hide; we model exactly the capabilities we
     want; cleaner internal types.
   - _Con:_ Every client must adopt a new SDK — adoption friction is the whole
     game for an internal platform. Better only if you control 100% of clients.

## Decision

**Speak the OpenAI chat-completions shape on the front door.**

For a platform whose primary value is *reducing adoption friction for other
teams*, "change one `baseURL`" beats "learn our SDK" decisively. Compatibility
is the product.

## Consequences

- **We own the translation layer.** Non-OpenAI providers (Anthropic first) need
  bidirectional mapping to/from the OpenAI shape. We document each impedance
  mismatch we hit — that record is authentic platform-engineering evidence.
- **Streaming must match OpenAI SSE semantics** (`data:` chunks, `[DONE]`
  sentinel), established from Phase 1 so later middleware handles async
  iterables natively.
- **Capability aliases (`smart`, `fast`, `cheap`)** ride on top of the standard
  `model` field: teams code against capability names and the platform swaps
  providers underneath without a client deploy.
- We accept a leaky abstraction at the edges (provider-specific features that
  don't map cleanly). Where a feature can't be represented, we surface a clear
  error rather than silently dropping it.
