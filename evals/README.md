# relay-evals

Python eval harness for the [Relay](../README.md) gateway. Runs YAML prompt
suites through Relay, scores responses, and emits a report — the same way unit
tests exercise code, evals exercise the models behind Relay's model aliases.

Wired into CI as a **regression gate** (Phase 4): a prompt or model-routing
change that drops suite scores below the baseline fails the build.

## Usage (once Phase 4 lands)

```bash
uv sync
uv run relay-evals run suites/ --base-url http://localhost:3000
uv run relay-evals compare runA.json runB.json
uv run relay-evals report run.json --format markdown
```

Today this is a skeleton: the CLI exposes `version` and a stub `run`, and
`pytest` passes. See the [build plan](../docs/design.md) for the roadmap.
