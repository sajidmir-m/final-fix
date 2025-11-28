/**
 * Java Rule-Based Patcher Module
 * Generates patches for common Java errors
 */

import { ParsedError, PatchResult } from "./patcher";
// @ts-ignore - diff package types may not be available
import { createTwoFilesPatch } from "diff";

export class JavaPatcher {
  /**
   * Generate a patch for the given Java error
   */
  generatePatch(code: string, error: ParsedError): PatchResult | null {
    const lines = code.split("\n");

    switch (error.errorType) {
      case "NullPointerException":
        return this.patchNullPointerException(code, lines, error);
      case "ArrayIndexOutOfBoundsException":
        return this.patchArrayIndexOutOfBounds(code, lines, error);
      case "ClassNotFoundException":
        return this.patchClassNotFoundException(code, lines, error);
      case "IllegalArgumentException":
        return this.patchIllegalArgumentException(code, lines, error);
      case "NumberFormatException":
        return this.patchNumberFormatException(code, lines, error);
      default:
        return this.attemptGenericPatch(code, lines, error);
    }
  }

  private patchNullPointerException(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Add null check
      const methodCallMatch = line.match(/(\w+)\.(\w+)\s*\(/);
      if (methodCallMatch) {
        const objName = methodCallMatch[1];
        const indent = line.match(/^\s*/)?.[0] || "";
        const guard = `${indent}if (${objName} != null) {\n${indent}    ${line.trim()}\n${indent}}`;
        patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
        changesMade.push(`Added null check for ${objName} at line ${error.lineNumber}`);
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.java", "patched.java", code, patchedCode, "original", "patched"),
        explanation: `Fixed NullPointerException: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.75,
      };
    }

    return null;
  }

  private patchArrayIndexOutOfBounds(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Add bounds check
      const arrayAccessMatch = line.match(/(\w+)\[(\w+)\]/);
      if (arrayAccessMatch) {
        const arrName = arrayAccessMatch[1];
        const indexVar = arrayAccessMatch[2];
        const indent = line.match(/^\s*/)?.[0] || "";
        const guard = `${indent}if (${indexVar} >= 0 && ${indexVar} < ${arrName}.length) {\n${indent}    ${line.trim()}\n${indent}}`;
        patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
        changesMade.push(`Added bounds check for array access at line ${error.lineNumber}`);
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.java", "patched.java", code, patchedCode, "original", "patched"),
        explanation: `Fixed ArrayIndexOutOfBoundsException: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.8,
      };
    }

    return null;
  }

  private patchClassNotFoundException(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    // Try to add import statement
    const classMatch = error.message.match(/ClassNotFoundException:\s*(\w+)/);
    if (classMatch) {
      const className = classMatch[1];
      // Check if import is missing
      if (!code.includes(`import`) || !code.includes(className)) {
        patchedLines.splice(0, 0, `import ${className};`);
        changesMade.push(`Added import statement for ${className}`);
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.java", "patched.java", code, patchedCode, "original", "patched"),
        explanation: `Fixed ClassNotFoundException: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.6,
      };
    }

    return null;
  }

  private patchIllegalArgumentException(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    // Usually requires manual intervention
    return null;
  }

  private patchNumberFormatException(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Wrap parseInt/parseDouble in try-catch
      if (line.includes("parseInt") || line.includes("parseDouble") || line.includes("parseFloat")) {
        const indent = line.match(/^\s*/)?.[0] || "";
        const tryCatch = `${indent}try {\n${indent}    ${line.trim()}\n${indent}} catch (NumberFormatException e) {\n${indent}    // Handle invalid number format\n${indent}}`;
        patchedLines.splice(lineIdx, 1, ...tryCatch.split("\n"));
        changesMade.push(`Added try-catch for number parsing at line ${error.lineNumber}`);
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.java", "patched.java", code, patchedCode, "original", "patched"),
        explanation: `Fixed NumberFormatException: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.7,
      };
    }

    return null;
  }

  private attemptGenericPatch(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    return null;
  }
}

