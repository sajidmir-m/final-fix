/**
 * Language Support Configuration
 * Defines supported languages and their properties
 */

export type SupportedLanguage = "python" | "javascript" | "java" | "typescript" | "c" | "cpp";

export interface LanguageConfig {
  name: string;
  extension: string;
  monacoLanguage: string;
  keywords: string[];
  commonErrors: string[];
}

export const LANGUAGE_CONFIGS: Record<SupportedLanguage, LanguageConfig> = {
  python: {
    name: "Python",
    extension: ".py",
    monacoLanguage: "python",
    keywords: ["def", "class", "import", "if", "for", "while", "try", "except"],
    commonErrors: [
      "SyntaxError",
      "IndentationError",
      "IndexError",
      "TypeError",
      "NameError",
      "AttributeError",
      "KeyError",
      "ValueError",
      "ZeroDivisionError",
      "RecursionError",
    ],
  },
  javascript: {
    name: "JavaScript",
    extension: ".js",
    monacoLanguage: "javascript",
    keywords: ["function", "const", "let", "var", "if", "for", "while", "try", "catch"],
    commonErrors: [
      "SyntaxError",
      "TypeError",
      "ReferenceError",
      "RangeError",
      "URIError",
      "EvalError",
    ],
  },
  typescript: {
    name: "TypeScript",
    extension: ".ts",
    monacoLanguage: "typescript",
    keywords: ["function", "const", "let", "var", "interface", "type", "class"],
    commonErrors: [
      "SyntaxError",
      "TypeError",
      "ReferenceError",
      "RangeError",
      "TS2304", // Cannot find name
      "TS2322", // Type error
      "TS2345", // Argument type error
    ],
  },
  java: {
    name: "Java",
    extension: ".java",
    monacoLanguage: "java",
    keywords: ["public", "class", "private", "static", "void", "int", "String"],
    commonErrors: [
      "SyntaxError",
      "NullPointerException",
      "ArrayIndexOutOfBoundsException",
      "ClassNotFoundException",
      "IllegalArgumentException",
      "NumberFormatException",
    ],
  },
  c: {
    name: "C",
    extension: ".c",
    monacoLanguage: "c",
    keywords: ["int", "char", "float", "double", "void", "struct", "typedef", "include"],
    commonErrors: [
      "syntax error",
      "undefined reference",
      "segmentation fault",
      "array subscript out of range",
      "dereferencing pointer",
    ],
  },
  cpp: {
    name: "C++",
    extension: ".cpp",
    monacoLanguage: "cpp",
    keywords: ["int", "char", "float", "double", "void", "class", "namespace", "include", "using"],
    commonErrors: [
      "syntax error",
      "undefined reference",
      "segmentation fault",
      "array subscript out of range",
      "dereferencing pointer",
      "std::out_of_range",
    ],
  },
};

/**
 * Detect language from code content
 */
export function detectLanguage(code: string): SupportedLanguage {
  // Check for language-specific patterns
  if (code.includes("#include") && (code.includes("<iostream>") || code.includes("<stdio.h>"))) {
    if (code.includes("namespace std") || code.includes("std::") || code.includes("using namespace")) {
      return "cpp";
    }
    return "c";
  }
  if (code.includes("public class") || code.includes("public static void main")) {
    return "java";
  }
  if (code.includes("interface ") && code.includes(": ")) {
    return "typescript";
  }
  if (code.includes("function ") || code.includes("const ") || code.includes("let ")) {
    // Could be JS or TS, check for type annotations
    if (code.includes(": string") || code.includes(": number") || code.includes(": boolean")) {
      return "typescript";
    }
    return "javascript";
  }
  if (code.includes("def ") || code.includes("import ") || code.includes("print(")) {
    return "python";
  }
  
  // Default to Python
  return "python";
}

/**
 * Get language configuration
 */
export function getLanguageConfig(language: SupportedLanguage): LanguageConfig {
  return LANGUAGE_CONFIGS[language];
}

