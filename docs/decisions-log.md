# Decisions log

The messy, contemporaneous record — distinct from the polished ADRs. One dated
paragraph per moment I hesitated between two approaches: what the options were,
what I picked, what I expected. When reality disagrees later, I add a follow-up.
Mine this before interviews for real trade-off / reversal stories.

---

**2026-08-19 — Package manager: pnpm vs npm workspaces.**
Went with pnpm workspaces (stated stack choice; strict node_modules catches
phantom-dependency bugs). Friction on this Windows box: corepack couldn't write
into `Program Files` (needs admin), so installed pnpm to the user-level npm
prefix instead. Expected: clean `apps/*` + `packages/*` topology with
`workspace:*` linking. Watch for: whether the strictness bites when wiring up
provider SDKs later.

**2026-08-19 — Monorepo now vs later.**
Chose a monorepo from commit one (`apps/gateway`, `packages/shared`, `evals/`)
even though only the gateway has real code yet. Bet: the shared Zod contract and
the two-language split (TS gateway + Python evals) justify the structure early,
and retrofitting a workspace after the fact is more disruptive than starting
with one. Cost: a heavier skeleton commit than a single-package start.

**2026-08-19 — Client-disconnect abort: `request.raw` vs `reply.raw` 'close'.**
Wired cancellation so an abandoned request aborts the upstream Ollama call and
stops burning tokens. First hung the abort on `request.raw`'s `close` event —
looked right, passed every `inject()` unit test. But live, *every* request 502'd
with "timeout": `request.raw` 'close' fires the instant the small request body
finishes uploading, not when the client hangs up, so it aborted calls mid-flight.
Fix: listen on `reply.raw` 'close' and only abort when `!writableFinished`. Two
lessons worth retelling: (1) `inject()` doesn't model socket lifecycle, so
disconnect logic needs a real listening server to test; (2) "request closed" and
"client went away" are different events. Should add a real-socket disconnect test.

**2026-08-19 — Streaming-first from Phase 1 (not a later retrofit).**
Chose to make `chatStream` a first-class part of the `Provider` interface now,
and to pull the first stream frame *before* committing SSE headers so a
connection failure still surfaces as a real HTTP status instead of a 200 with an
error body. Costs a little complexity in the route today; the bet (per the build
plan) is that retrofitting streaming through logging/cost/cancellation later is
far more painful. Watch for whether the "value vs stream" duality stays absent.

**2026-08-19 — Gateway `/healthz` returns a typed, schema-validated body.**
Could have returned a bare `{ ok: true }`. Instead the health payload is a Zod
schema in `@relay/shared` that the gateway satisfies and the test validates.
Slightly more ceremony for a health check, but it exercises the shared-package
boundary from day one so it isn't dead scaffolding.
