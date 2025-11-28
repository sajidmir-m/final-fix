/**
 * Error Parser Module
 * Parses stderr/stack traces into structured error objects
 */

export interface ParsedError {
  errorType: string;
  message: string;
  lineNumber: number | null;
  columnNumber: number | null;
  functionName: string | null;
  codeSnippet: string | null;
  fullTrace: string;
  stack?: ErrorStackFrame[];
}

export interface ErrorStackFrame {
  file: string;
  line: number;
  function: string;
  code: string;
}

export class ErrorParser {
  /**
   * Parse stderr text into structured error information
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

    // Parse error type/message from final traceback line - improved detection
    const stderrLines = stderr.trim().split("\n");
    const finalErrorLine =
      [...stderrLines].reverse().find((line) => /\w+Error/.test(line) || /\w+Exception/.test(line) || /error/i.test(line) || /syntax/i.test(line)) ?? stderrLines[stderrLines.length - 1];
    
    // Try multiple error patterns
    const errorPatterns = [
      /(\w+Error):\s*(.*)/,           // Python: SyntaxError, TypeError, etc.
      /(\w+Exception):\s*(.*)/,        // Java: NullPointerException, etc.
      /(error|Error|ERROR)[:\s]+(.*)/i, // Generic error
      /(syntax\s+error|Syntax\s+Error)[:\s]*(.*)/i, // Syntax errors
      /(undefined\s+reference)[:\s]*(.*)/i, // C/C++ undefined reference
      /(segmentation\s+fault)[:\s]*(.*)/i, // C/C++ segfault
    ];
    
    for (const pattern of errorPatterns) {
      const match = finalErrorLine.match(pattern);
      if (match) {
        errorType = match[1].charAt(0).toUpperCase() + match[1].slice(1).replace(/\s+/g, "");
        message = match[2] ? match[2].trim() : match[0];
        break;
      }
    }

    // Parse line number - try multiple patterns
    const lineMatch = stderr.match(/line (\d+)/i);
    if (lineMatch) {
      lineNumber = parseInt(lineMatch[1]);
    } else {
      // Try to find line number from traceback format
      const tracebackMatch = stderr.match(/File\s+[<"].*[>"],\s*line\s+(\d+)/i);
      if (tracebackMatch) {
        lineNumber = parseInt(tracebackMatch[1]);
      }
    }

    // Parse column number
    const colMatch = stderr.match(/column (\d+)/i);
    if (colMatch) {
      columnNumber = parseInt(colMatch[1]);
    }

    // Parse function name
    const funcMatch = stderr.match(/in (\w+)/);
    if (funcMatch) {
      functionName = funcMatch[1];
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

    // Extract just the error message
    const messageMatch = finalErrorLine.match(/:\s*(.+?)(?:$)/);
    if (messageMatch) {
      message = messageMatch[1].trim();
    }

    return {
      errorType,
      message,
      lineNumber,
      columnNumber,
      functionName,
      codeSnippet,
      fullTrace: stderr,
    };
  }

  /**
   * Determine error category for patch generation
   */
  categorizeError(error: ParsedError): string {
    const type = error.errorType.toLowerCase();

    if (type.includes("syntax")) return "syntax";
    if (type.includes("index")) return "index";
    if (type.includes("recursion")) return "recursion";
    if (type.includes("type")) return "type";
    if (type.includes("zerodivision")) return "zero_division";
    if (type.includes("name")) return "name";
    if (type.includes("attribute")) return "attribute";
    if (type.includes("key")) return "key";
    if (type.includes("indentation")) return "indentation";

    return "unknown";
  }
}
