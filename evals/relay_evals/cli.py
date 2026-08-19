"""Typer CLI entrypoint for relay-evals.

Phase 0 ships the skeleton (`version`, a stub `run`). Phase 4 fills in async
suite execution, scorers, `compare`, and `report`.
"""

from __future__ import annotations

import typer

from relay_evals import __version__

app = typer.Typer(
    add_completion=False,
    help="Run prompt-suite evals through the Relay gateway.",
)


@app.command()
def version() -> None:
    """Print the relay-evals version."""
    typer.echo(__version__)


@app.command()
def run(
    suites: str = typer.Argument(..., help="Path to a suite file or directory."),
    base_url: str = typer.Option(
        "http://localhost:3000",
        "--base-url",
        help="Base URL of the Relay gateway to evaluate against.",
    ),
) -> None:
    """Run one or more eval suites (not yet implemented — see Phase 4)."""
    typer.echo(f"relay-evals run: suites={suites!r} base_url={base_url!r}")
    raise typer.Exit(code=0)


if __name__ == "__main__":
    app()
