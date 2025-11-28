import { describe, expect, it, vi, afterEach } from "vitest";
import { RepairLoop } from "../repairLoop";
import { CodeSandbox } from "../sandbox";

const mockFetch = (payload: unknown) =>
  vi.fn().mockResolvedValue({
    ok: true,
    json: async () => payload,
  });

describe("Remote integrations", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("maps backend repair responses and session id", async () => {
    const loop = new RepairLoop(2);
    (loop as any).remoteUrl = "https://backend.example.com";
    const backendResponse = {
      sessionId: "sess-123",
      originalCode: "print('a')",
      finalCode: "print('a')",
      success: true,
      iterations: [
        {
          iterationNumber: 0,
          inputCode: "print('a')",
          executionResult: { stdout: "a", stderr: "", exitCode: 0, executionTime: 1, timedOut: false },
          parsedError: null,
          patch: null,
          success: true,
          timestamp: Date.now(),
        },
      ],
      totalTime: 5,
      summary: "✓",
      telemetry: { iterations: 1, avgIterationMs: 5 },
    };

    vi.stubGlobal("fetch", mockFetch(backendResponse));
    const result = await (loop as any).repairRemote("print('a')", "");
    expect(result.sessionId).toBe("sess-123");
    expect(result.iterations).toHaveLength(1);
  });

  it("hydrates remote sandbox execution", async () => {
    const sandbox = new CodeSandbox();
    (sandbox as any).backendUrl = "https://backend.example.com";
    vi.stubGlobal(
      "fetch",
      mockFetch({
        stdout: "ok",
        stderr: "",
        exitCode: 0,
        executionTime: 10,
        timedOut: false,
      })
    );

    const result = await (sandbox as any).executeRemote("print('ok')", "");
    expect(result.stdout).toBe("ok");
    expect(result.exitCode).toBe(0);
  });
});

