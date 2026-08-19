from typer.testing import CliRunner

from relay_evals import __version__
from relay_evals.cli import app

runner = CliRunner()


def test_version_matches_package() -> None:
    result = runner.invoke(app, ["version"])
    assert result.exit_code == 0
    assert __version__ in result.stdout


def test_run_stub_exits_cleanly() -> None:
    result = runner.invoke(app, ["run", "suites/", "--base-url", "http://localhost:3000"])
    assert result.exit_code == 0
    assert "relay-evals run" in result.stdout
