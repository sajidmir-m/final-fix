"""
Rule-based patcher mirroring the client heuristics.
"""

from __future__ import annotations

import difflib
from dataclasses import dataclass
from typing import Callable, List, Optional

from .error_parser import ParsedError


@dataclass
class PatchResult:
    patched_code: str
    diff: str
    explanation: str
    changes_made: List[str]
    confidence: float


class RuleBasedPatcher:
    def __init__(self) -> None:
        self._rules: List[Callable[[str, ParsedError], Optional[PatchResult]]] = [
            self._patch_name_error,
            self._patch_attribute_error,
            self._patch_key_error,
            self._patch_value_error,
        ]

    def generate_patch(self, code: str, error: ParsedError) -> Optional[PatchResult]:
        for rule in self._rules:
            patch = rule(code, error)
            if patch:
                return patch
        return None

    @staticmethod
    def _build_diff(original: str, patched: str) -> str:
        return "\n".join(
            difflib.unified_diff(
                original.splitlines(),
                patched.splitlines(),
                fromfile="original.py",
                tofile="patched.py",
                lineterm="",
            )
        )

    def _patch_name_error(self, code: str, error: ParsedError) -> Optional[PatchResult]:
        if error.error_type != "NameError" or not error.message:
            return None
        match = "name '" in error.message and "'" in error.message.split("name '", 1)[1]
        if not match or not error.line_number:
            return None
        lines = code.splitlines()
        line_idx = error.line_number - 1
        identifier = error.message.split("name '", 1)[1].split("'", 1)[0]
        if any(identifier in line for line in lines[: line_idx + 1]):
            return None
        lines.insert(0, f"{identifier} = None  # AutoFix placeholder")
        patched_code = "\n".join(lines)
        return PatchResult(
            patched_code=patched_code,
            diff=self._build_diff(code, patched_code),
            explanation=f"Declared missing identifier '{identifier}'",
            changes_made=[f"Prefixed script with placeholder for {identifier}"],
            confidence=0.4,
        )

    def _patch_attribute_error(self, code: str, error: ParsedError) -> Optional[PatchResult]:
        if error.error_type != "AttributeError" or not error.line_number:
            return None
        lines = code.splitlines()
        idx = error.line_number - 1
        indent = len(lines[idx]) - len(lines[idx].lstrip())
        target_line = lines[idx].lstrip()
        attr_name = self._extract_between(error.message, "'", "'")
        object_name = target_line.split(".", 1)[0].strip()
        guard = " " * indent + f"if hasattr({object_name}, '{attr_name}'):\n"
        guard += " " * (indent + 4) + target_line
        patched_lines = lines[:idx] + guard.splitlines() + lines[idx + 1 :]
        patched_code = "\n".join(patched_lines)
        return PatchResult(
            patched_code=patched_code,
            diff=self._build_diff(code, patched_code),
            explanation="Added hasattr guard",
            changes_made=["Wrapped attribute access with hasattr"],
            confidence=0.5,
        )

    def _patch_key_error(self, code: str, error: ParsedError) -> Optional[PatchResult]:
        if error.error_type != "KeyError" or not error.line_number:
            return None
        lines = code.splitlines()
        idx = error.line_number - 1
        line = lines[idx]
        if "[" not in line or "]" not in line:
            return None
        before, after = line.split("[", 1)
        key = after.split("]", 1)[0]
        replacement = f"{before}.get({key}, None)"
        lines[idx] = replacement
        patched_code = "\n".join(lines)
        return PatchResult(
            patched_code=patched_code,
            diff=self._build_diff(code, patched_code),
            explanation="Converted dict indexing to safe get()",
            changes_made=["Replaced [] with dict.get"],
            confidence=0.6,
        )

    def _patch_value_error(self, code: str, error: ParsedError) -> Optional[PatchResult]:
        if error.error_type != "ValueError" or not error.line_number:
            return None
        lines = code.splitlines()
        idx = error.line_number - 1
        line = lines[idx]
        indent = len(line) - len(line.lstrip())
        body = line.lstrip()
        guard = " " * indent + "try:\n"
        guard += " " * (indent + 4) + body + "\n"
        guard += (
            " " * indent
            + "except ValueError:\n"
            + " " * (indent + 4)
            + "# AutoFix prevented ValueError\n"
            + " " * (indent + 4)
            + "pass"
        )
        patched_lines = lines[:idx] + guard.splitlines() + lines[idx + 1 :]
        patched_code = "\n".join(patched_lines)
        return PatchResult(
            patched_code=patched_code,
            diff=self._build_diff(code, patched_code),
            explanation="Wrapped code in try/except ValueError",
            changes_made=["Added ValueError safeguard"],
            confidence=0.55,
        )

    @staticmethod
    def _extract_between(text: str, start: str, end: str) -> str:
        if start not in text or end not in text.split(start, 1)[1]:
            return ""
        return text.split(start, 1)[1].split(end, 1)[0]

