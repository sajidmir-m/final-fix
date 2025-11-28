/**
 * Java Error Parser Module
 * Parses Java errors into structured error objects
 */

import { ParsedError, ErrorStackFrame } from "./errorParser";

export class JavaErrorParser {
  /**
   * Parse Java error text into structured error information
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

    // Parse Java exception format: ExceptionType: message
    const exceptionMatch = stderr.match(/(\w+Exception):\s*(.+)/);
    if (exceptionMatch) {
      errorType = exceptionMatch[1];
      message = exceptionMatch[2].trim();
    }

    // Parse line number from Java stack trace: at Class.method(File.java:line)
    const stackTracePattern = /at\s+.+\.(\w+)\s*\(.+\.java:(\d+)\)/;
    const stackMatch = stderr.match(stackTracePattern);
    if (stackMatch) {
      functionName = stackMatch[1];
      lineNumber = parseInt(stackMatch[2]);
    }

    // Alternative: parse from error message
    if (!lineNumber) {
      const lineMatch = stderr.match(/line\s+(\d+)/i);
      if (lineMatch) {
        lineNumber = parseInt(lineMatch[1]);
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

    // Parse full stack trace
    const fullStackPattern = /at\s+(.+?)\s*\((.+?\.java):(\d+)\)/g;
    let fullMatch;
    while ((fullMatch = fullStackPattern.exec(stderr)) !== null) {
      stack.push({
        file: fullMatch[2],
        line: parseInt(fullMatch[3]),
        function: fullMatch[1],
        code: "",
      });
    }

    return {
      errorType,
      message: message.trim(),
      lineNumber,
      columnNumber: null,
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

    if (type.includes("nullpointer")) return "null";
    if (type.includes("arrayindex")) return "array";
    if (type.includes("classnotfound")) return "class";
    if (type.includes("illegalargument")) return "argument";
    if (type.includes("numberformat")) return "format";
    if (type.includes("syntax")) return "syntax";

    return "unknown";
  }
}

