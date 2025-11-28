/**
 * JavaScript/TypeScript Rule-Based Patcher Module
 * Generates patches for common JavaScript/TypeScript errors
 */

import { ParsedError, PatchResult } from "./patcher";
// @ts-ignore - diff package types may not be available
import { createTwoFilesPatch } from "diff";

export class JavaScriptPatcher {
  /**
   * Generate a patch for the given JavaScript/TypeScript error
   */
  generatePatch(code: string, error: ParsedError): PatchResult | null {
    const lines = code.split("\n");

    switch (error.errorType) {
      case "SyntaxError":
        return this.patchSyntaxError(code, lines, error);
      case "TypeError":
        return this.patchTypeError(code, lines, error);
      case "ReferenceError":
        return this.patchReferenceError(code, lines, error);
      case "RangeError":
        return this.patchRangeError(code, lines, error);
      default:
        if (error.errorType.startsWith("TypeScriptError")) {
          return this.patchTypeScriptError(code, lines, error);
        }
        return this.attemptGenericPatch(code, lines, error);
    }
  }

  private patchSyntaxError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Missing semicolon
      if (error.message.includes("Unexpected token") || error.message.includes("missing")) {
        if (!line.trim().endsWith(";") && !line.trim().endsWith("{") && !line.trim().endsWith("}")) {
          patchedLines[lineIdx] = line + ";";
          changesMade.push(`Added missing semicolon at line ${error.lineNumber}`);
        }
      }

      // Missing closing brace
      if (error.message.includes("Unexpected end") || error.message.includes("brace")) {
        const openBraces = (line.match(/{/g) || []).length;
        const closeBraces = (line.match(/}/g) || []).length;
        if (openBraces > closeBraces) {
          patchedLines[lineIdx] = line + "}";
          changesMade.push(`Added missing closing brace at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.js", "patched.js", code, patchedCode, "original", "patched"),
        explanation: `Fixed syntax error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.8,
      };
    }

    return null;
  }

  private patchTypeError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Cannot read property of undefined/null
      if (error.message.includes("Cannot read") || error.message.includes("undefined")) {
        // Add optional chaining or null check
        const propertyMatch = line.match(/(\w+)\.(\w+)/);
        if (propertyMatch) {
          const objName = propertyMatch[1];
          const propName = propertyMatch[2];
          const indent = line.match(/^\s*/)?.[0] || "";
          const guard = `${indent}if (${objName} != null) {\n${indent}    ${line.trim()}\n${indent}}`;
          patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
          changesMade.push(`Added null check for ${objName} at line ${error.lineNumber}`);
        } else {
          // Try optional chaining
          patchedLines[lineIdx] = line.replace(/\.(\w+)/g, "?.$1");
          changesMade.push(`Added optional chaining at line ${error.lineNumber}`);
        }
      }

      // Type conversion issues
      if (error.message.includes("is not a function")) {
        // Try to add type conversion or fix method call
        const funcMatch = line.match(/(\w+)\(/);
        if (funcMatch) {
          const varName = funcMatch[1];
          patchedLines[lineIdx] = line.replace(new RegExp(`\\b${varName}\\s*\\(`), `${varName}?.()`);
          changesMade.push(`Added optional chaining for function call at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.js", "patched.js", code, patchedCode, "original", "patched"),
        explanation: `Fixed type error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.7,
      };
    }

    return null;
  }

  private patchReferenceError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.message.includes("is not defined")) {
      const varMatch = error.message.match(/(\w+)\s+is not defined/);
      if (varMatch && error.lineNumber) {
        const varName = varMatch[1];
        const lineIdx = error.lineNumber - 1;
        
        // Check if variable is used before declaration
        const usedBefore = patchedLines.slice(0, lineIdx).some(l => l.includes(varName));
        if (!usedBefore) {
          // Add variable declaration at the top
          const indent = patchedLines[lineIdx].match(/^\s*/)?.[0] || "";
          patchedLines.splice(0, 0, `${indent}let ${varName};`);
          changesMade.push(`Declared missing variable '${varName}'`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.js", "patched.js", code, patchedCode, "original", "patched"),
        explanation: `Fixed reference error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.6,
      };
    }

    return null;
  }

  private patchRangeError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Array index out of range
      if (error.message.includes("Invalid array length") || error.message.includes("out of range")) {
        const arrayMatch = line.match(/(\w+)\[(\w+)\]/);
        if (arrayMatch) {
          const arrName = arrayMatch[1];
          const indexVar = arrayMatch[2];
          const indent = line.match(/^\s*/)?.[0] || "";
          const guard = `${indent}if (${indexVar} >= 0 && ${indexVar} < ${arrName}.length) {\n${indent}    ${line.trim()}\n${indent}}`;
          patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
          changesMade.push(`Added bounds check for array access at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.js", "patched.js", code, patchedCode, "original", "patched"),
        explanation: `Fixed range error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.75,
      };
    }

    return null;
  }

  private patchTypeScriptError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // TS2304: Cannot find name
      if (error.errorType.includes("TS2304")) {
        const nameMatch = error.message.match(/Cannot find name '(\w+)'/);
        if (nameMatch) {
          const varName = nameMatch[1];
          const indent = line.match(/^\s*/)?.[0] || "";
          patchedLines.splice(0, 0, `${indent}let ${varName}: any;`);
          changesMade.push(`Declared missing variable '${varName}' with type annotation`);
        }
      }

      // TS2322: Type error
      if (error.errorType.includes("TS2322")) {
        // Try to add type assertion
        const typeMatch = error.message.match(/Type '(\w+)' is not assignable to type '(\w+)'/);
        if (typeMatch) {
          patchedLines[lineIdx] = line.replace(/(\w+)\s*=/g, "$1 as any =");
          changesMade.push(`Added type assertion at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.ts", "patched.ts", code, patchedCode, "original", "patched"),
        explanation: `Fixed TypeScript error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.65,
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

