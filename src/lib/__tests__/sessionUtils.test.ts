import { describe, expect, it } from "vitest";
import { buildRepairReport, decodeSharePayload, encodeSharePayload } from "../sessionUtils";
import type { RepairResult } from "../repairLoop";

const baseResult = ({
  sessionId = "sess-42",
}: Partial<RepairResult> & { sessionId?: string | null } = {}): RepairResult => ({
  originalCode: "print('hello')",
  finalCode: "print('hello')",
  success: true,
  iterations: [
    {
      iterationNumber: 0,
      inputCode: "print('hello')",
      executionResult: { stdout: "hello", stderr: "", exitCode: 0, executionTime: 1, timedOut: false },
      parsedError: null,
      patch: null,
      success: true,
      timestamp: Date.now(),
    },
  ],
  totalTime: 5,
  summary: "✓",
  telemetry: { iterations: 1, avgIterationMs: 5 },
  sessionId,
});

describe("session utils", () => {
  it("encodes and decodes share payloads while preserving session id", () => {
    const payload = {
      code: "print('hello')",
      stdin: "",
      maxIterations: 3,
      repairResult: baseResult(),
    };

    const encoded = encodeSharePayload(payload);
    const decoded = decodeSharePayload(encoded);

    expect(decoded.repairResult.sessionId).toBe("sess-42");
    expect(decoded.code).toBe(payload.code);
  });

  it("builds report mentioning session id", () => {
    const report = buildRepairReport({
      repairResult: baseResult(),
      maxIterations: 3,
      stdin: "",
    });

    expect(report).toContain("Session ID");
    expect(report).toContain("sess-42");
  });
});

