import { describe, expect, it } from "vitest";
import { RepairLoop } from "../repairLoop";
import { ExecutionResult } from "../sandbox";

describe("RepairLoop telemetry", () => {
  it("captures telemetry even when code succeeds first try", async () => {
    const loop = new RepairLoop(2);
    // @ts-expect-error override private sandbox for deterministic testing
    loop.sandbox = {
      execute: async () =>
        ({
          stdout: "ok",
          stderr: "",
          exitCode: 0,
          executionTime: 1,
          timedOut: false,
        }) as ExecutionResult,
    };

    const result = await loop.repair("print('ok')");
    expect(result.success).toBe(true);
    expect(result.telemetry?.iterations).toBe(1);
  });
});

