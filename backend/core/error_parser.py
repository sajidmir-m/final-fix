"""
Parse Python tracebacks into structured metadata for downstream patching.
"""

from __future__ import annotations

import re
from dataclasses import dataclass
from typing import List, Optional


@dataclass
class ParsedTrace:
    file: str
    line: int
    function: str
    code: str


@dataclass
class ParsedError:
    error_type: str
    message: str
    line_number: Optional[int]
    function_name: Optional[str]
    stack: List[ParsedTrace]
    raw: str


FRAME_RE = re.compile(
    r'File "(.+?)", line (\d+), in ([^\n]+)\n\s+(.*)'
)


class ErrorParser:
    def parse(self, stderr: str) -> Optional[ParsedError]:
        if not stderr.strip():
            return None

        stack: List[ParsedTrace] = []
        for match in FRAME_RE.finditer(stderr):
            stack.append(
                ParsedTrace(
                    file=match.group(1),
                    line=int(match.group(2)),
                    function=match.group(3),
                    code=match.group(4),
                )
            )

        type_match = re.search(r"([A-Za-z_]+Error):\s*(.*)", stderr.strip().splitlines()[-1])
        if type_match:
            error_type = type_match.group(1)
            message = type_match.group(2)
        else:
            error_type = "UnknownError"
            message = stderr.strip().splitlines()[-1]

        line_number = stack[-1].line if stack else None
        function_name = stack[-1].function if stack else None

        return ParsedError(
            error_type=error_type,
            message=message,
            line_number=line_number,
            function_name=function_name,
            stack=stack,
            raw=stderr,
        )

