"""
Server-side orchestration of the autonomous repair workflow.
"""

from __future__ import annotations

import time
import uuid
from dataclasses import asdict, dataclass, field
from typing import Dict, List, Optional

from .error_parser import ErrorParser, ParsedError
from .patcher import PatchResult, RuleBasedPatcher
from .sandbox import Sandbox


@dataclass
class Iteration:
    iteration_number: int
    input_code: str
    stdout: str
    stderr: str
    exit_code: int
    parsed_error: Optional[ParsedError]
    patch: Optional[PatchResult]
    success: bool
    duration_ms: float
    timestamp: float
    timed_out: bool


@dataclass
class RepairResult:
    original_code: str
    final_code: str
    success: bool
    iterations: List[Iteration]
    total_time: float
    summary: str
    telemetry: Dict[str, float] = field(default_factory=dict)


class RepairLoop:
    def __init__(self, max_iterations: int = 3):
        self.sandbox = Sandbox()
        self.parser = ErrorParser()
        self.patcher = RuleBasedPatcher()
        self.max_iterations = max_iterations

    def repair(self, code: str, stdin: str = "") -> RepairResult:
        start_time = time.time()
        iterations: List[Iteration] = []
        current_code = code

        for i in range(self.max_iterations):
            iter_start = time.time()
            snapshot_code = current_code
            execution = self.sandbox.execute(current_code, stdin)

            parsed_error = None
            patch: Optional[PatchResult] = None
            success = execution["exit_code"] == 0

            if not success:
                parsed_error = self.parser.parse(execution["stderr"])
                if parsed_error:
                    patch = self.patcher.generate_patch(current_code, parsed_error)
                    if patch:
                        current_code = patch.patched_code

            iterations.append(
                Iteration(
                    iteration_number=i,
                    input_code=snapshot_code,
                    stdout=execution["stdout"],
                    stderr=execution["stderr"],
                    exit_code=execution["exit_code"],
                    parsed_error=parsed_error,
                    patch=patch,
                    success=success,
                    duration_ms=(time.time() - iter_start) * 1000,
                    timestamp=time.time(),
                    timed_out=execution["timed_out"],
                )
            )

            if success or not patch:
                break

        total_time = time.time() - start_time
        success = iterations[-1].success if iterations else False
        summary = self._build_summary(iterations, success)
        telemetry = {
            "iterations": len(iterations),
            "avg_iteration_ms": total_time * 1000 / max(len(iterations), 1),
        }

        return RepairResult(
            original_code=code,
            final_code=current_code,
            success=success,
            iterations=iterations,
            total_time=total_time * 1000,
            summary=summary,
            telemetry=telemetry,
        )

    @staticmethod
    def _build_summary(iterations: List[Iteration], success: bool) -> str:
        if not iterations:
            return "No iterations executed."
        if success:
            return f"✓ Repair succeeded after {len(iterations)} iteration(s)."
        last = iterations[-1]
        error = last.parsed_error.error_type if last.parsed_error else "Unknown error"
        return f"✗ Repair failed after {len(iterations)} iteration(s). Last error: {error}."


class SessionStore:
    def __init__(self):
        self._sessions: Dict[str, RepairResult] = {}

    def create_session(self, result: RepairResult) -> str:
        session_id = str(uuid.uuid4())
        self._sessions[session_id] = result
        return session_id

    def get_session(self, session_id: str) -> Optional[RepairResult]:
        return self._sessions.get(session_id)

    def update_session(self, session_id: str, result: RepairResult) -> None:
        self._sessions[session_id] = result

