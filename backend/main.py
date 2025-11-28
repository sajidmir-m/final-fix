from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from core.repair_loop import RepairLoop, RepairResult, SessionStore
from core.sandbox import Sandbox
from core.error_parser import ParsedError
from core.patcher import PatchResult

app = FastAPI(title="AutoFix AI Backend", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sandbox = Sandbox()
session_store = SessionStore()


@app.get("/")
def root():
    return {
        "name": "AutoFix AI Backend",
        "version": "1.0.0",
        "status": "running",
        "endpoints": {
            "run": "/api/run",
            "repair": "/api/repair",
            "session": "/api/session",
            "docs": "/docs"
        }
    }


class RunPayload(BaseModel):
    code: str
    stdin: str | None = ""


class RepairPayload(BaseModel):
    code: str
    stdin: str | None = ""
    max_iterations: int = Field(default=3, ge=1, le=10)


def serialize_parsed_error(error: ParsedError | None):
    if not error:
        return None
    return {
        "errorType": error.error_type,
        "message": error.message,
        "lineNumber": error.line_number,
        "functionName": error.function_name,
        "stack": [
            {
                "file": frame.file,
                "line": frame.line,
                "function": frame.function,
                "code": frame.code,
            }
            for frame in error.stack
        ],
        "fullTrace": error.raw,
    }


def serialize_patch(patch: PatchResult | None):
    if not patch:
        return None
    return {
        "patchedCode": patch.patched_code,
        "diff": patch.diff,
        "explanation": patch.explanation,
        "changesMade": patch.changes_made,
        "confidence": patch.confidence,
    }


def serialize_result(result: RepairResult):
    return {
        "originalCode": result.original_code,
        "finalCode": result.final_code,
        "success": result.success,
        "iterations": [
            {
                "iterationNumber": it.iteration_number,
                "inputCode": it.input_code,
                "executionResult": {
                    "stdout": it.stdout,
                    "stderr": it.stderr,
                    "exitCode": it.exit_code,
                    "executionTime": it.duration_ms,
                    "timedOut": it.timed_out,
                },
                "parsedError": serialize_parsed_error(it.parsed_error),
                "patch": serialize_patch(it.patch),
                "success": it.success,
                "timestamp": int(it.timestamp * 1000),
            }
            for it in result.iterations
        ],
        "totalTime": result.total_time,
        "summary": result.summary,
        "telemetry": result.telemetry,
    }


def run_repair(payload: RepairPayload) -> RepairResult:
    loop = RepairLoop(max_iterations=payload.max_iterations)
    return loop.repair(payload.code, payload.stdin or "")


@app.post("/api/run")
def run_code(payload: RunPayload):
    result = sandbox.execute(payload.code, payload.stdin or "")
    return {
        "stdout": result["stdout"],
        "stderr": result["stderr"],
        "exitCode": result["exit_code"],
        "timedOut": result["timed_out"],
        "executionTime": result["execution_time_ms"],
    }


@app.post("/api/repair")
def repair_code(payload: RepairPayload):
    result = run_repair(payload)
    session_id = session_store.create_session(result)
    response = serialize_result(result)
    response["sessionId"] = session_id
    return response


@app.post("/api/session")
def create_session(payload: RepairPayload):
    result = run_repair(payload)
    session_id = session_store.create_session(result)
    response = serialize_result(result)
    response["sessionId"] = session_id
    return response


@app.get("/api/session/{session_id}")
def read_session(session_id: str):
    result = session_store.get_session(session_id)
    if not result:
        raise HTTPException(status_code=404, detail="Session not found")
    response = serialize_result(result)
    response["sessionId"] = session_id
    return response


@app.post("/api/session/{session_id}/repair")
def re_repair(session_id: str, payload: RepairPayload):
    if not session_store.get_session(session_id):
        raise HTTPException(status_code=404, detail="Session not found")
    result = run_repair(payload)
    session_store.update_session(session_id, result)
    response = serialize_result(result)
    response["sessionId"] = session_id
    return response

