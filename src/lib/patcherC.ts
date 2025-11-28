/**
 * C/C++ Rule-Based Patcher Module
 * Generates patches for common C/C++ errors
 */

import { ParsedError, PatchResult } from "./patcher";
// @ts-ignore - diff package types may not be available
import { createTwoFilesPatch } from "diff";

export class CPatcher {
  /**
   * Generate a patch for the given C/C++ error
   */
  generatePatch(code: string, error: ParsedError): PatchResult | null {
    const lines = code.split("\n");

    switch (error.errorType) {
      case "SyntaxError":
      case "Error":
        return this.patchSyntaxError(code, lines, error);
      case "UndefinedReferenceError":
        return this.patchUndefinedReference(code, lines, error);
      case "ArrayIndexError":
        return this.patchArrayIndexError(code, lines, error);
      case "NullPointerError":
        return this.patchNullPointerError(code, lines, error);
      default:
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

    if (!error.lineNumber) {
      const lineMatch = error.message.match(/line\s+(\d+)/i);
      if (lineMatch) {
        error.lineNumber = parseInt(lineMatch[1]);
      }
    }

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      if (lineIdx >= 0 && lineIdx < patchedLines.length) {
        const line = patchedLines[lineIdx];

        // Missing semicolon
        if (error.message.includes("expected ';'") || error.message.includes("missing ';'")) {
          if (!line.trim().endsWith(";") && !line.trim().endsWith("{") && !line.trim().endsWith("}")) {
            patchedLines[lineIdx] = line + ";";
            changesMade.push(`Added missing semicolon at line ${error.lineNumber}`);
          }
        }

        // Missing closing brace
        if (error.message.includes("expected '}'") || error.message.includes("missing '}'")) {
          const openBraces = (line.match(/{/g) || []).length;
          const closeBraces = (line.match(/}/g) || []).length;
          if (openBraces > closeBraces) {
            patchedLines[lineIdx] = line + "}";
            changesMade.push(`Added missing closing brace at line ${error.lineNumber}`);
          }
        }

        // Missing closing parenthesis
        if (error.message.includes("expected ')'") || error.message.includes("missing ')'")) {
          const openParens = (line.match(/\(/g) || []).length;
          const closeParens = (line.match(/\)/g) || []).length;
          if (openParens > closeParens) {
            patchedLines[lineIdx] = line + ")";
            changesMade.push(`Added missing closing parenthesis at line ${error.lineNumber}`);
          }
        }

        // Missing include
        if (error.message.includes("undeclared") && error.message.includes("std::")) {
          if (!code.includes("#include <iostream>")) {
            patchedLines.splice(0, 0, "#include <iostream>");
            changesMade.push("Added missing #include <iostream>");
          }
        }
      }
    }

    // Fix unmatched braces/parentheses at file level
    const braceCount = (code.match(/{/g) || []).length - (code.match(/}/g) || []).length;
    const parenCount = (code.match(/\(/g) || []).length - (code.match(/\)/g) || []).length;

    if (braceCount > 0 && changesMade.length === 0) {
      patchedLines.push("}".repeat(braceCount));
      changesMade.push(`Added ${braceCount} closing brace(s) at end of file`);
    }
    if (parenCount > 0 && changesMade.length === 0) {
      patchedLines.push(")".repeat(parenCount));
      changesMade.push(`Added ${parenCount} closing parenthesis(es) at end of file`);
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.c", "patched.c", code, patchedCode, "original", "patched"),
        explanation: `Fixed syntax error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.75,
      };
    }

    return null;
  }

  private patchUndefinedReference(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    // Extract function name from error
    const funcMatch = error.message.match(/undefined reference to ['"](.+?)['"]/);
    if (funcMatch) {
      const funcName = funcMatch[1];
      // Check if function is declared but not defined
      if (code.includes(`${funcName}(`) && !code.includes(`{`)) {
        // Try to add function definition
        const declarationMatch = code.match(new RegExp(`(\\w+\\s+)?${funcName}\\s*\\([^)]*\\)\\s*;`));
        if (declarationMatch) {
          const declaration = declarationMatch[0].replace(";", "");
          const indent = "    ";
          const definition = `${declaration}\n{\n${indent}// TODO: Implement ${funcName}\n${indent}return 0;\n}`;
          const lineIdx = code.indexOf(declarationMatch[0]);
          const actualLineIdx = code.substring(0, lineIdx).split("\n").length - 1;
          patchedLines[actualLineIdx] = definition;
          changesMade.push(`Added function definition for ${funcName}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.c", "patched.c", code, patchedCode, "original", "patched"),
        explanation: `Fixed undefined reference: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.6,
      };
    }

    return null;
  }

  private patchArrayIndexError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      if (lineIdx >= 0 && lineIdx < patchedLines.length) {
        const line = patchedLines[lineIdx];
        const arrayMatch = line.match(/(\w+)\[(\w+)\]/);
        if (arrayMatch) {
          const arrName = arrayMatch[1];
          const indexVar = arrayMatch[2];
          const indent = line.match(/^\s*/)?.[0] || "";
          const guard = `${indent}if (${indexVar} >= 0 && ${indexVar} < sizeof(${arrName})/sizeof(${arrName}[0])) {\n${indent}    ${line.trim()}\n${indent}}`;
          patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
          changesMade.push(`Added bounds check for array access at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.c", "patched.c", code, patchedCode, "original", "patched"),
        explanation: `Fixed array index error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.7,
      };
    }

    return null;
  }

  private patchNullPointerError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      if (lineIdx >= 0 && lineIdx < patchedLines.length) {
        const line = patchedLines[lineIdx];
        const pointerMatch = line.match(/(\w+)\s*->\s*(\w+)/) || line.match(/(\w+)\s*\[/);
        if (pointerMatch) {
          const ptrName = pointerMatch[1];
          const indent = line.match(/^\s*/)?.[0] || "";
          const guard = `${indent}if (${ptrName} != NULL) {\n${indent}    ${line.trim()}\n${indent}}`;
          patchedLines.splice(lineIdx, 1, ...guard.split("\n"));
          changesMade.push(`Added null pointer check for ${ptrName} at line ${error.lineNumber}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch("original.c", "patched.c", code, patchedCode, "original", "patched"),
        explanation: `Fixed null pointer error: ${changesMade.join("; ")}`,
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

