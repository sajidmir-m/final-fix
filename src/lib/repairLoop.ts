/**
 * Repair Loop Orchestrator
 * Manages the autonomous debugging cycle
 */

import { CodeSandbox, ExecutionResult } from "./sandbox";
import { ErrorParser, ParsedError } from "./errorParser";
import { JavaScriptErrorParser } from "./errorParserJS";
import { JavaErrorParser } from "./errorParserJava";
import { CErrorParser } from "./errorParserC";
import { RuleBasedPatcher, PatchResult } from "./patcher";
import { JavaScriptPatcher } from "./patcherJS";
import { JavaPatcher } from "./patcherJava";
import { CPatcher } from "./patcherC";
import { SupportedLanguage, detectLanguage, getLanguageConfig } from "./languages";
import { AIPatcher, AIConfig } from "./aiPatcher";

export interface Iteration {
  iterationNumber: number;
  inputCode: string;
  executionResult: ExecutionResult;
  parsedError: ParsedError | null;
  patch: PatchResult | null;
  success: boolean;
  timestamp: number;
}

export interface RepairResult {
  originalCode: string;
  finalCode: string;
  success: boolean;
  iterations: Iteration[];
  totalTime: number;
  summary: string;
  telemetry?: Record<string, number>;
  sessionId?: string | null;
}

export class RepairLoop {
  private sandbox: CodeSandbox;
  private errorParser: ErrorParser | JavaScriptErrorParser | JavaErrorParser | CErrorParser;
  private patcher: RuleBasedPatcher | JavaScriptPatcher | JavaPatcher | CPatcher;
  private aiPatcher: AIPatcher | null = null;
  private maxIterations: number;
  private remoteUrl?: string;
  private language: SupportedLanguage;
  private useAI: boolean = false;

  constructor(
    maxIterations: number = 3,
    language?: SupportedLanguage,
    remoteUrl?: string | null,
    aiConfig?: AIConfig
  ) {
    this.maxIterations = maxIterations;
    this.remoteUrl = remoteUrl || undefined;
    this.language = language || "python";
    this.sandbox = new CodeSandbox(this.language);

    // Initialize AI patcher if config provided
    if (aiConfig && aiConfig.apiKey) {
      this.aiPatcher = new AIPatcher(aiConfig);
      this.useAI = true;
    }

    // Initialize language-specific parsers and patchers
    if (this.language === "javascript" || this.language === "typescript") {
      this.errorParser = new JavaScriptErrorParser();
      this.patcher = new JavaScriptPatcher();
    } else if (this.language === "java") {
      this.errorParser = new JavaErrorParser();
      this.patcher = new JavaPatcher();
    } else if (this.language === "c" || this.language === "cpp") {
      this.errorParser = new CErrorParser();
      this.patcher = new CPatcher();
    } else {
      this.errorParser = new ErrorParser();
      this.patcher = new RuleBasedPatcher();
    }
    
    if (!this.remoteUrl) {
      this.remoteUrl = import.meta.env?.VITE_BACKEND_URL;
    }
  }

  /**
   * Execute the autonomous repair loop
   */
  async repair(code: string, stdin: string = ""): Promise<RepairResult> {
    if (this.remoteUrl) {
      return this.repairRemote(code, stdin);
    }

    const startTime = Date.now();
    const iterations: Iteration[] = [];
    let currentCode = code;
    let lastPatchedCode: string | null = null; // Track the last successfully patched code
    let success = false;

    for (let i = 0; i < this.maxIterations; i++) {
      const iteration: Iteration = {
        iterationNumber: i,
        inputCode: currentCode,
        executionResult: { stdout: "", stderr: "", exitCode: 0, executionTime: 0, timedOut: false },
        parsedError: null,
        patch: null,
        success: false,
        timestamp: Date.now(),
      };

      // Step 1: Execute code
      iteration.executionResult = await this.sandbox.execute(currentCode, stdin);

      // Step 2: Check if successful
      if (iteration.executionResult.exitCode === 0) {
        iteration.success = true;
        success = true;
        iterations.push(iteration);
        // Keep currentCode as is (it may have been patched)
        break;
      }

      // Step 3: Parse error
      if (this.language === "javascript" || this.language === "typescript") {
        iteration.parsedError = (this.errorParser as JavaScriptErrorParser).parse(
          iteration.executionResult.stderr,
          currentCode,
          this.language
        );
      } else if (this.language === "java") {
        iteration.parsedError = (this.errorParser as JavaErrorParser).parse(
          iteration.executionResult.stderr,
          currentCode
        );
      } else if (this.language === "c" || this.language === "cpp") {
        iteration.parsedError = (this.errorParser as CErrorParser).parse(
          iteration.executionResult.stderr,
          currentCode
        );
      } else {
        iteration.parsedError = (this.errorParser as ErrorParser).parse(
          iteration.executionResult.stderr,
          currentCode
        );
      }

      if (!iteration.parsedError) {
        // No parseable error, can't continue
        iterations.push(iteration);
        break;
      }

      // Step 4: Generate patch - try AI first, fall back to rule-based
      if (this.useAI && this.aiPatcher) {
        iteration.patch = await this.aiPatcher.generatePatch(
          currentCode,
          iteration.parsedError,
          this.language
        );
      }

      // Fall back to rule-based patcher if AI didn't generate a patch
      if (!iteration.patch) {
        if (this.language === "javascript" || this.language === "typescript") {
          iteration.patch = (this.patcher as JavaScriptPatcher).generatePatch(currentCode, iteration.parsedError);
        } else if (this.language === "java") {
          iteration.patch = (this.patcher as JavaPatcher).generatePatch(currentCode, iteration.parsedError);
        } else if (this.language === "c" || this.language === "cpp") {
          iteration.patch = (this.patcher as CPatcher).generatePatch(currentCode, iteration.parsedError);
        } else {
          iteration.patch = (this.patcher as RuleBasedPatcher).generatePatch(currentCode, iteration.parsedError);
        }
      }

      if (!iteration.patch) {
        // Can't generate patch, stop here
        iterations.push(iteration);
        break;
      }

      // Step 5: Apply patch - ensure we use the patched code
      if (iteration.patch && iteration.patch.patchedCode) {
        const patched = iteration.patch.patchedCode;
        // Only update if actually different
        if (patched.trim() !== currentCode.trim()) {
          currentCode = patched;
          lastPatchedCode = patched; // Track the last patched code
        }
      }
      iterations.push(iteration);

      // If this was the last iteration, run one more time to verify
      if (i === this.maxIterations - 1) {
        const finalExecution = await this.sandbox.execute(currentCode, stdin);
        if (finalExecution.exitCode === 0) {
          success = true;
        }
      }
    }

    const totalTime = Date.now() - startTime;

    // Determine finalCode: prioritize AI-generated patches, then use lastPatchedCode
    let finalCode = currentCode;
    
    // First, check for AI-generated patches (they're usually better)
    const aiPatches = iterations.filter(it => 
      it.patch && 
      it.patch.patchedCode && 
      it.patch.explanation?.includes("AI fixed")
    );
    
    if (aiPatches.length > 0) {
      // Use the last AI-generated patch
      const lastAIPatch = aiPatches[aiPatches.length - 1];
      if (lastAIPatch.patch && lastAIPatch.patch.patchedCode) {
        const aiFixedCode = lastAIPatch.patch.patchedCode;
        if (aiFixedCode.trim() !== code.trim() && aiFixedCode.length > 0) {
          finalCode = aiFixedCode;
        }
      }
    }
    
    // If no AI patch or AI patch is invalid, use lastPatchedCode
    if ((!aiPatches.length || finalCode === currentCode) && lastPatchedCode && lastPatchedCode.trim() !== code.trim()) {
      finalCode = lastPatchedCode;
    } else if (finalCode === currentCode) {
      // Fallback: check all patches
      const patches = iterations.filter(it => it.patch && it.patch.patchedCode);
      if (patches.length > 0) {
        const lastPatch = patches[patches.length - 1];
        if (lastPatch.patch && lastPatch.patch.patchedCode) {
          const patchedCode = lastPatch.patch.patchedCode;
          if (patchedCode.trim() !== code.trim() && patchedCode.length > 0) {
            finalCode = patchedCode;
          }
        }
      }
    }

    return {
      originalCode: code,
      finalCode: finalCode,
      success,
      iterations,
      totalTime,
      summary: this.generateSummary(iterations, success),
      telemetry: {
        iterations: iterations.length,
        avgIterationMs: iterations.length ? totalTime / iterations.length : totalTime,
      },
      sessionId: null,
    };
  }

  private async repairRemote(code: string, stdin: string): Promise<RepairResult> {
    const response = await fetch(`${this.remoteUrl}/api/repair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, stdin, max_iterations: this.maxIterations }),
    });

    if (!response.ok) {
      throw new Error(`Remote repair failed (${response.status})`);
    }

    const data = await response.json();
    const iterations: Iteration[] = (data.iterations || []).map((iteration: any) => ({
      iterationNumber: iteration.iterationNumber,
      inputCode: iteration.inputCode,
      executionResult: {
        stdout: iteration.executionResult?.stdout ?? "",
        stderr: iteration.executionResult?.stderr ?? "",
        exitCode: iteration.executionResult?.exitCode ?? 1,
        executionTime: iteration.executionResult?.executionTime ?? 0,
        timedOut: iteration.executionResult?.timedOut ?? false,
      },
      parsedError: iteration.parsedError ?? null,
      patch: iteration.patch ?? null,
      success: Boolean(iteration.success),
      timestamp: iteration.timestamp ?? Date.now(),
    }));
    return {
      originalCode: data.originalCode,
      finalCode: data.finalCode,
      success: data.success,
      iterations,
      totalTime: data.totalTime,
      summary: data.summary,
      telemetry: data.telemetry,
      sessionId: data.sessionId ?? null,
    };
  }

  private generateSummary(iterations: Iteration[], success: boolean): string {
    if (iterations.length === 0) {
      return "No iterations performed.";
    }

    if (success) {
      const lastIteration = iterations[iterations.length - 1];
      if (lastIteration.iterationNumber === 0 && lastIteration.success) {
        return "✓ Code executed successfully on first attempt!";
      } else {
        const fixes = iterations
          .filter((it) => it.patch)
          .map((it) => it.patch?.explanation)
          .join("; ");
        return `✓ Code repaired successfully after ${iterations.length} iteration(s). Fixes applied: ${fixes}`;
      }
    } else {
      const lastIteration = iterations[iterations.length - 1];
      const lastError = lastIteration.parsedError?.errorType || "Unknown error";
      return `✗ Failed to repair code after ${iterations.length} iteration(s). Last error: ${lastError}. Manual intervention may be required.`;
    }
  }
}
