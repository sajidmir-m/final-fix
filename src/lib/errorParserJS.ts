/**
 * JavaScript Error Parser Module
 * Parses JavaScript/TypeScript errors into structured error objects
 */

import { ParsedError, ErrorStackFrame } from "./errorParser";
import type { SupportedLanguage } from "./languages";

export class JavaScriptErrorParser {
  /**
   * Parse JavaScript error text into structured error information
   */
  parse(stderr: string, code: string, language: SupportedLanguage = "javascript"): ParsedError | null {
    if (!stderr || stderr.trim().length === 0) {
      return null;
    }

    const lines = stderr.split("\n");
    let errorType = "UnknownError";
    let message = stderr;
    let lineNumber: number | null = null;
    let columnNumber: number | null = null;
    let functionName: string | null = null;
    let codeSnippet: string | null = null;
    const stack: ErrorStackFrame[] = [];

    // Parse error type from common JavaScript error patterns
    const errorPatterns = [
      /(\w+Error):\s*(.+)/,
      /(\w+Exception):\s*(.+)/,
      /TS(\d+):\s*(.+)/, // TypeScript errors
    ];

    for (const pattern of errorPatterns) {
      const match = stderr.match(pattern);
      if (match) {
        if (match[1].startsWith("TS")) {
          errorType = `TypeScriptError${match[1]}`;
          message = match[2] || match[3] || "";
        } else {
          errorType = match[1];
          message = match[2] || "";
        }
        break;
      }
    }

    // Parse line number from various formats
    const linePatterns = [
      /:(\d+):(\d+)/, // Standard format: file.js:10:5
      /line\s+(\d+)/i,
      /at\s+.*:(\d+):(\d+)/, // Stack trace format
    ];

    for (const pattern of linePatterns) {
      const match = stderr.match(pattern);
      if (match) {
        lineNumber = parseInt(match[1]);
        if (match[2]) {
          columnNumber = parseInt(match[2]);
        }
        break;
      }
    }

    // Parse function name from stack traces
    const funcPatterns = [
      /at\s+(\w+)\s*\(/,
      /in\s+(\w+)/,
    ];

    for (const pattern of funcPatterns) {
      const match = stderr.match(pattern);
      if (match) {
        functionName = match[1];
        break;
      }
    }

    // Extract code snippet if line number is available
    if (lineNumber !== null) {
      const codeLines = code.split("\n");
      if (lineNumber > 0 && lineNumber <= codeLines.length) {
        const start = Math.max(0, lineNumber - 2);
        const end = Math.min(codeLines.length, lineNumber + 1);
        codeSnippet = codeLines
          .slice(start, end)
          .map((line, idx) => {
            const lineNum = start + idx + 1;
            const marker = lineNum === lineNumber ? ">" : " ";
            return `${marker} ${lineNum}: ${line}`;
          })
          .join("\n");
      }
    }

    // Parse stack trace
    const stackPattern = /at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/g;
    let stackMatch;
    while ((stackMatch = stackPattern.exec(stderr)) !== null) {
      stack.push({
        file: stackMatch[2],
        line: parseInt(stackMatch[3]),
        function: stackMatch[1],
        code: "",
      });
    }

    return {
      errorType,
      message: message.trim(),
      lineNumber,
      columnNumber,
      functionName,
      codeSnippet,
      fullTrace: stderr,
      stack: stack.length > 0 ? stack : undefined,
    };
  }

  /**
   * Determine error category for patch generation
   */
  categorizeError(error: ParsedError): string {
    const type = error.errorType.toLowerCase();

    if (type.includes("syntax")) return "syntax";
    if (type.includes("reference") || type.includes("cannot find")) return "reference";
    if (type.includes("type") || type.startsWith("ts")) return "type";
    if (type.includes("range")) return "range";
    if (type.includes("null") || type.includes("undefined")) return "null";
    if (type.includes("array")) return "array";

    return "unknown";
  }
}

