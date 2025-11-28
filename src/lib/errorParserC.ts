/**
 * C/C++ Error Parser Module
 * Parses C/C++ compiler errors into structured error objects
 */

import { ParsedError, ErrorStackFrame } from "./errorParser";

export class CErrorParser {
  /**
   * Parse C/C++ error text into structured error information
   */
  parse(stderr: string, code: string): ParsedError | null {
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

    // Parse GCC/Clang error format: file.c:line:column: error: message
    const gccErrorPattern = /(.+):(\d+):(\d+):\s*(error|warning):\s*(.+)/;
    const gccMatch = stderr.match(gccErrorPattern);
    
    if (gccMatch) {
      lineNumber = parseInt(gccMatch[2]);
      columnNumber = parseInt(gccMatch[3]);
      errorType = gccMatch[4].charAt(0).toUpperCase() + gccMatch[4].slice(1) + "Error";
      message = gccMatch[5].trim();
    } else {
      // Try alternative format: error: message at line X
      const altPattern = /error[:\s]+(.+?)(?:at\s+line\s+(\d+)|$)/i;
      const altMatch = stderr.match(altPattern);
      if (altMatch) {
        message = altMatch[1].trim();
        if (altMatch[2]) {
          lineNumber = parseInt(altMatch[2]);
        }
      }
      
      // Determine error type from message
      if (message.includes("undefined reference")) {
        errorType = "UndefinedReferenceError";
      } else if (message.includes("syntax error") || message.includes("expected")) {
        errorType = "SyntaxError";
      } else if (message.includes("segmentation fault") || message.includes("segfault")) {
        errorType = "SegmentationFault";
      } else if (message.includes("array subscript")) {
        errorType = "ArrayIndexError";
      } else if (message.includes("dereferencing")) {
        errorType = "NullPointerError";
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
    if (type.includes("undefined") || type.includes("reference")) return "reference";
    if (type.includes("segmentation") || type.includes("fault")) return "memory";
    if (type.includes("array") || type.includes("index")) return "array";
    if (type.includes("null") || type.includes("pointer")) return "pointer";
    if (type.includes("type")) return "type";

    return "unknown";
  }
}

