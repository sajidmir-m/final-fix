"""
Secure sandbox that executes Python snippets via subprocess with resource limits.
"""

from __future__ import annotations

import os
import subprocess
import tempfile
import textwrap
import time
from pathlib import Path
from typing import Optional, TypedDict

try:
    import resource  # type: ignore
except ImportError:  # pragma: no cover - unavailable on Windows
    resource = None  # type: ignore


class SandboxResult(TypedDict):
    stdout: str
    stderr: str
    exit_code: int
    execution_time_ms: float
    timed_out: bool


class Sandbox:
    def __init__(self, timeout_seconds: float = 5.0, memory_limit_mb: int = 64):
        self.timeout_seconds = timeout_seconds
        self.memory_limit_mb = memory_limit_mb

    def execute(self, code: str, stdin: str = "") -> SandboxResult:
        """
        Execute user code in a temporary file using the system Python interpreter.
        Each execution receives an isolated working directory plus CPU/memory limits.
        """
        wrapped_code = self._wrap_code(code)

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = Path(tmp_dir) / "main.py"
            tmp_path.write_text(wrapped_code, encoding="utf-8")

            try:
                start = time.perf_counter()
                completed = subprocess.run(
                    ["python", "-I", str(tmp_path)],
                    input=stdin.encode(),
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    timeout=self.timeout_seconds,
                    check=False,
                    cwd=tmp_dir,
                    env={
                        "PYTHONIOENCODING": "utf-8",
                        "PYTHONDONTWRITEBYTECODE": "1",
                    },
                    preexec_fn=self._limit_resources if self._supports_limits else None,
                )
                duration = (time.perf_counter() - start) * 1000
                return SandboxResult(
                    stdout=completed.stdout.decode(),
                    stderr=completed.stderr.decode(),
                    exit_code=completed.returncode,
                    execution_time_ms=duration,
                    timed_out=False,
                )
            except subprocess.TimeoutExpired as exc:
                return SandboxResult(
                    stdout=exc.stdout.decode() if exc.stdout else "",
                    stderr=(exc.stderr.decode() if exc.stderr else "")
                    + "\nExecution timed out",
                    exit_code=124,
                    execution_time_ms=self.timeout_seconds * 1000,
                    timed_out=True,
                )

    @property
    def _supports_limits(self) -> bool:  # pragma: no cover - platform guard
        return resource is not None and os.name != "nt"

    def _limit_resources(self):  # pragma: no cover - requires POSIX
        if resource is None:
            return
        # Limit CPU seconds and address space
        resource.setrlimit(resource.RLIMIT_CPU, (self.timeout_seconds, self.timeout_seconds))
        bytes_limit = self.memory_limit_mb * 1024 * 1024
        resource.setrlimit(resource.RLIMIT_AS, (bytes_limit, bytes_limit))
        resource.setrlimit(resource.RLIMIT_CORE, (0, 0))

    @staticmethod
    def _wrap_code(code: str) -> str:
        """
        Basic wrapper to ensure prints flush immediately for streaming output.
        """
        prelude = textwrap.dedent(
            """
            import sys
            sys.setrecursionlimit(10_000)
            """
        ).strip()
        return f"{prelude}\n\n{code.strip()}\n"

