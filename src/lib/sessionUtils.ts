import type { RepairResult } from "./repairLoop";

export interface SharePayload {
  code: string;
  stdin: string;
  maxIterations: number;
  repairResult: RepairResult;
}

const base64Encode = (value: string) => {
  if (typeof btoa === "function") {
    return btoa(encodeURIComponent(value));
  }
  if (typeof globalThis !== "undefined" && (globalThis as any).Buffer) {
    return (globalThis as any).Buffer.from(encodeURIComponent(value), "utf-8").toString("base64");
  }
  throw new Error("Base64 encoding unavailable in this environment");
};

const base64Decode = (value: string) => {
  if (typeof atob === "function") {
    return decodeURIComponent(atob(value));
  }
  if (typeof globalThis !== "undefined" && (globalThis as any).Buffer) {
    return decodeURIComponent((globalThis as any).Buffer.from(value, "base64").toString("utf-8"));
  }
  throw new Error("Base64 decoding unavailable in this environment");
};

export function encodeSharePayload(payload: SharePayload): string {
  return base64Encode(JSON.stringify(payload));
}

export function decodeSharePayload(token: string): SharePayload {
  const json = base64Decode(token);
  return JSON.parse(json) as SharePayload;
}

interface ReportConfig {
  repairResult: RepairResult;
  maxIterations: number;
  stdin: string;
}

export function buildRepairReport({ repairResult, maxIterations, stdin }: ReportConfig): string {
  const lines: string[] = [];
  lines.push("# AutoFix-AI Repair Report");
  lines.push("");
  lines.push(`- **Generated:** ${new Date().toLocaleString()}`);
  lines.push(`- **Iterations:** ${repairResult.iterations.length}`);
  lines.push(`- **Total Time:** ${repairResult.totalTime}ms`);
  lines.push(`- **Result:** ${repairResult.success ? "Success ✅" : "Failed ❌"}`);
  if (repairResult.sessionId) {
    lines.push(`- **Session ID:** ${repairResult.sessionId}`);
  }
  lines.push("");
  lines.push("## Summary");
  lines.push(repairResult.summary);
  lines.push("");
  lines.push("## Configuration");
  lines.push(`- Max iterations: ${maxIterations}`);
  lines.push(`- Standard input: ${stdin ? `\`${stdin}\`` : "_empty_"}`);
  lines.push("");
  lines.push("## Iterations");

  repairResult.iterations.forEach((iteration) => {
    lines.push(`### Iteration ${iteration.iterationNumber + 1}`);
    lines.push(`- Exit code: ${iteration.executionResult.exitCode}`);
    lines.push(`- Execution time: ${iteration.executionResult.executionTime}ms`);
    if (iteration.parsedError) {
      lines.push(`- Error: ${iteration.parsedError.errorType} (${iteration.parsedError.message})`);
      if (iteration.parsedError.lineNumber) {
        lines.push(`- Line: ${iteration.parsedError.lineNumber}`);
      }
    }
    if (iteration.patch) {
      lines.push(`- Patch: ${iteration.patch.explanation}`);
      lines.push("```diff");
      lines.push(iteration.patch.diff.trim());
      lines.push("```");
    }
    lines.push("");
  });

  lines.push("## Final Code");
  lines.push("```python");
  lines.push(repairResult.finalCode);
  lines.push("```");
  lines.push("");
  lines.push("## Original Code");
  lines.push("```python");
  lines.push(repairResult.originalCode);
  lines.push("```");

  return lines.join("\n");
}

