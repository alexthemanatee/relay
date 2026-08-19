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

**2026-08-19 — Gateway `/healthz` returns a typed, schema-validated body.**
Could have returned a bare `{ ok: true }`. Instead the health payload is a Zod
schema in `@relay/shared` that the gateway satisfies and the test validates.
Slightly more ceremony for a health check, but it exercises the shared-package
boundary from day one so it isn't dead scaffolding.
