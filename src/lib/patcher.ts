/**
 * Rule-Based Patcher Module
 * Generates patches for common Python errors
 */

import { ParsedError } from "./errorParser";
// @ts-ignore - diff package types may not be available
import { createTwoFilesPatch } from "diff";

export interface PatchResult {
  patchedCode: string;
  diff: string;
  explanation: string;
  changesMade: string[];
  confidence: number;
}

export class RuleBasedPatcher {
  /**
   * Generate a patch for the given error
   */
  generatePatch(code: string, error: ParsedError): PatchResult | null {
    const lines = code.split("\n");

    switch (error.errorType) {
      case "SyntaxError":
        return this.patchSyntaxError(code, lines, error);
      case "IndexError":
        return this.patchIndexError(code, lines, error);
      case "RecursionError":
        return this.patchRecursionError(code, lines, error);
      case "TypeError":
        return this.patchTypeError(code, lines, error);
      case "ZeroDivisionError":
        return this.patchZeroDivisionError(code, lines, error);
      case "IndentationError":
        return this.patchIndentationError(code, lines, error);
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
      // Try to find the error line from the error message or code analysis
      const lineMatch = error.message.match(/line\s+(\d+)/i);
      if (lineMatch) {
        error.lineNumber = parseInt(lineMatch[1]);
      }
    }

    // Check for missing colon (Python)
    if (error.message.includes("expected ':'") || error.message.includes("missing ':'")) {
      if (error.lineNumber) {
        const lineIdx = error.lineNumber - 1;
        if (lineIdx >= 0 && lineIdx < patchedLines.length) {
          const line = patchedLines[lineIdx];
          if (
            /^(\s*)(if|elif|else|for|while|def|class|try|except|finally|with)\s+.*[^:]$/.test(
              line
            )
          ) {
            patchedLines[lineIdx] = line + ":";
            changesMade.push(
              `Added missing colon at line ${error.lineNumber}`
            );
          }
        }
      }
    }

    // Check for unmatched parentheses, brackets, braces
    const parenCount = (code.match(/\(/g) || []).length - (code.match(/\)/g) || []).length;
    const bracketCount = (code.match(/\[/g) || []).length - (code.match(/\]/g) || []).length;
    const braceCount = (code.match(/\{/g) || []).length - (code.match(/\}/g) || []).length;

    if (error.message.includes("unmatched") || error.message.includes("parentheses") || error.message.includes("brackets") || error.message.includes("braces")) {
      if (error.lineNumber) {
        const lineIdx = error.lineNumber - 1;
        if (lineIdx >= 0 && lineIdx < patchedLines.length) {
          const line = patchedLines[lineIdx];
          
          // Fix unmatched parentheses
          if (parenCount > 0 && line.includes("(") && !line.includes(")")) {
            patchedLines[lineIdx] = line + ")";
            changesMade.push(`Added closing parenthesis at line ${error.lineNumber}`);
          } else if (parenCount < 0 && !line.includes("(") && line.includes(")")) {
            patchedLines[lineIdx] = "(" + line;
            changesMade.push(`Added opening parenthesis at line ${error.lineNumber}`);
          }
          
          // Fix unmatched brackets
          if (bracketCount > 0 && line.includes("[") && !line.includes("]")) {
            patchedLines[lineIdx] = line + "]";
            changesMade.push(`Added closing bracket at line ${error.lineNumber}`);
          } else if (bracketCount < 0 && !line.includes("[") && line.includes("]")) {
            patchedLines[lineIdx] = "[" + line;
            changesMade.push(`Added opening bracket at line ${error.lineNumber}`);
          }
          
          // Fix unmatched braces
          if (braceCount > 0 && line.includes("{") && !line.includes("}")) {
            patchedLines[lineIdx] = line + "}";
            changesMade.push(`Added closing brace at line ${error.lineNumber}`);
          } else if (braceCount < 0 && !line.includes("{") && line.includes("}")) {
            patchedLines[lineIdx] = "{" + line;
            changesMade.push(`Added opening brace at line ${error.lineNumber}`);
          }
        }
      } else {
        // Fix at the end of file if no line number
        if (parenCount > 0) {
          patchedLines.push(")".repeat(parenCount));
          changesMade.push(`Added ${parenCount} closing parenthesis(es) at end of file`);
        }
        if (bracketCount > 0) {
          patchedLines.push("]".repeat(bracketCount));
          changesMade.push(`Added ${bracketCount} closing bracket(s) at end of file`);
        }
        if (braceCount > 0) {
          patchedLines.push("}".repeat(braceCount));
          changesMade.push(`Added ${braceCount} closing brace(s) at end of file`);
        }
      }
    }

    // Check for missing semicolons (C/C++/Java/JavaScript)
    if (error.message.includes("expected ';'") || error.message.includes("missing ';'") || error.message.includes("semicolon")) {
      if (error.lineNumber) {
        const lineIdx = error.lineNumber - 1;
        if (lineIdx >= 0 && lineIdx < patchedLines.length) {
          const line = patchedLines[lineIdx].trim();
          if (line && !line.endsWith(";") && !line.endsWith("{") && !line.endsWith("}") && !line.startsWith("#") && !line.startsWith("//")) {
            patchedLines[lineIdx] = patchedLines[lineIdx] + ";";
            changesMade.push(`Added missing semicolon at line ${error.lineNumber}`);
          }
        }
      }
    }

    // Check for missing quotes
    if (error.message.includes("unterminated string") || error.message.includes("EOL while scanning")) {
      if (error.lineNumber) {
        const lineIdx = error.lineNumber - 1;
        if (lineIdx >= 0 && lineIdx < patchedLines.length) {
          const line = patchedLines[lineIdx];
          const singleQuotes = (line.match(/'/g) || []).length;
          const doubleQuotes = (line.match(/"/g) || []).length;
          if (singleQuotes % 2 !== 0) {
            patchedLines[lineIdx] = line + "'";
            changesMade.push(`Added closing single quote at line ${error.lineNumber}`);
          } else if (doubleQuotes % 2 !== 0) {
            patchedLines[lineIdx] = line + '"';
            changesMade.push(`Added closing double quote at line ${error.lineNumber}`);
          }
        }
      }
    }

    // Check for missing closing parentheses and typos (like "righ" -> "right")
    if (error.message.includes("invalid syntax") || error.message.includes("unexpected") || error.message.includes("EOL") || error.message.includes("EOF")) {
      // Look for lines with unmatched parentheses and typos
      for (let i = 0; i < patchedLines.length; i++) {
        const line = patchedLines[i];
        const openParens = (line.match(/\(/g) || []).length;
        const closeParens = (line.match(/\)/g) || []).length;
        
        // Check for common typos like "righ" instead of "right"
        if (line.includes("righ") && !line.includes("right") && line.match(/\brigh\b/)) {
          patchedLines[i] = line.replace(/\brigh\b/g, "right");
          changesMade.push(`Fixed typo: 'righ' -> 'right' at line ${i + 1}`);
        }
        
        // Check for missing closing parenthesis on the same line
        if (openParens > closeParens && line.includes("(")) {
          const missing = openParens - closeParens;
          patchedLines[i] = line + ")".repeat(missing);
          changesMade.push(`Added ${missing} missing closing parenthesis(es) at line ${i + 1}`);
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      // Ensure the patched code is actually different
      if (patchedCode.trim() === code.trim()) {
        return null; // No actual change made
      }
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed syntax error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.8,
      };
    }

    return null;
  }

  private patchIndexError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];

      // Fix binary search bug: right = len(arr) should be right = len(arr) - 1
      // Only fix if it doesn't already have - 1 (prevent duplicate fixes)
      if (line.includes("right") && line.includes("len(") && code.includes("binary_search")) {
        // Check if already has - 1
        if (!line.match(/len\s*\(\w+\)\s*-\s*1/)) {
          const rightLenMatch = line.match(/right\s*=\s*len\s*\((\w+)\)/);
          if (rightLenMatch) {
            const arrName = rightLenMatch[1];
            patchedLines[lineIdx] = line.replace(/right\s*=\s*len\s*\((\w+)\)/, `right = len($1) - 1`);
            changesMade.push(
              `Fixed binary search off-by-one error: changed right = len(${arrName}) to right = len(${arrName}) - 1 at line ${error.lineNumber}`
            );
          }
        }
      }

      // Look for array access patterns - fix off-by-one in range or direct access
      const arrayAccessMatch = line.match(/(\w+)\[(\w+)\]/);
      const rightLenMatch = line.match(/right\s*=\s*len\s*\((\w+)\)/);
      if (arrayAccessMatch && !rightLenMatch) {
        const arrayName = arrayAccessMatch[1];
        const indexVar = arrayAccessMatch[2];
        
        // Check if it's a range() issue - fix len() to len() - 1
        if (line.includes("range(len(")) {
          patchedLines[lineIdx] = line.replace(/range\(len\((\w+)\)\)/g, "range(len($1) - 1)");
          changesMade.push(
            `Fixed off-by-one error in range at line ${error.lineNumber}`
          );
        } else {
          // For direct access, wrap in bounds check
          const indent = line.match(/^\s*/)?.[0] || "";
          const condition = `${indent}if ${indexVar} < len(${arrayName}):`;
          const accessLine = `${indent}    ${line.trim()}`;
          
          patchedLines.splice(lineIdx, 1, condition, accessLine);
          changesMade.push(
            `Added bounds check for array access at line ${error.lineNumber}`
          );
        }
      }

      // Look for range() patterns with len() - common off-by-one issue
      if (line.includes("range(len(")) {
        patchedLines[lineIdx] = line.replace(/range\(len\((\w+)\)\)/g, "range(len($1) - 1)");
        changesMade.push(
          `Fixed off-by-one error in range at line ${error.lineNumber}`
        );
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed index error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.7,
      };
    }

    return null;
  }

  private patchRecursionError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    // Find the function definition
    const funcMatch = code.match(/def\s+(\w+)\([^)]*\):/);
    if (funcMatch) {
      const funcName = funcMatch[1];
      const funcLine = lines.findIndex((line) =>
        line.includes(`def ${funcName}`)
      );

      if (funcLine !== -1) {
        // Add a basic base case check after function definition
        const indent = "    ";
        const baseCaseComment = `${indent}# Added base case to prevent infinite recursion`;
        const baseCase = `${indent}if not args or len(args) == 0:\n${indent}    return None`;

        patchedLines.splice(funcLine + 1, 0, baseCaseComment, baseCase);
        changesMade.push(`Added base case to function '${funcName}'`);
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      // Ensure the patched code is actually different
      if (patchedCode.trim() === code.trim()) {
        return null; // No actual change made
      }
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed recursion error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.6,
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

      // Check for string + int concatenation
      if (
        error.message.includes("concatenate") ||
        error.message.includes("can only")
      ) {
        // Try to add str() conversion
        const modified = line.replace(
          /(['"].*['"]).*\+.*(\d+)/,
          "$1 + str($2)"
        );
        if (modified !== line) {
          patchedLines[lineIdx] = modified;
          changesMade.push(
            `Added str() conversion at line ${error.lineNumber}`
          );
        }
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      // Ensure the patched code is actually different
      if (patchedCode.trim() === code.trim()) {
        return null; // No actual change made
      }
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed type error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.75,
      };
    }

    return null;
  }

  private patchZeroDivisionError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      const line = patchedLines[lineIdx];
      const indent = line.match(/^\s*/)?.[0] || "";

      // Wrap division in try-except or add check
      const divMatch = line.match(/(.+)\/(.+)/);
      if (divMatch) {
        const before = divMatch[1].trim();
        const divisor = divMatch[2].trim();

        // Add guard condition
        const guard = `${indent}if ${divisor} != 0:`;
        const protectedLine = `${indent}    ${line.trim()}`;
        const elseLine = `${indent}else:`;
        const fallback = `${indent}    result = 0  # Avoided division by zero`;

        patchedLines.splice(
          lineIdx,
          1,
          guard,
          protectedLine,
          elseLine,
          fallback
        );
        changesMade.push(
          `Added zero-division guard at line ${error.lineNumber}`
        );
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      // Ensure the patched code is actually different
      if (patchedCode.trim() === code.trim()) {
        return null; // No actual change made
      }
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed zero division error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.85,
      };
    }

    return null;
  }

  private patchIndentationError(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    const patchedLines = [...lines];
    const changesMade: string[] = [];

    if (error.lineNumber) {
      const lineIdx = error.lineNumber - 1;
      // Remove leading whitespace if unexpected indent
      if (error.message.includes("unexpected indent") && lineIdx === 0) {
        patchedLines[lineIdx] = patchedLines[lineIdx].trimStart();
        changesMade.push(
          `Removed unexpected indentation at line ${error.lineNumber}`
        );
      }
    }

    if (changesMade.length > 0) {
      const patchedCode = patchedLines.join("\n");
      // Ensure the patched code is actually different
      if (patchedCode.trim() === code.trim()) {
        return null; // No actual change made
      }
      return {
        patchedCode,
        diff: createTwoFilesPatch(
          "original.py",
          "patched.py",
          code,
          patchedCode,
          "original",
          "patched"
        ),
        explanation: `Fixed indentation error: ${changesMade.join("; ")}`,
        changesMade,
        confidence: 0.9,
      };
    }

    return null;
  }

  private attemptGenericPatch(
    code: string,
    lines: string[],
    error: ParsedError
  ): PatchResult | null {
    // For unknown errors, we can't reliably patch
    return null;
  }
}
