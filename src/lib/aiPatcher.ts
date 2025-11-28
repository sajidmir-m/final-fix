/**
 * AI-Powered Code Patcher
 * Uses AI to intelligently fix code errors
 */

import { ParsedError, PatchResult } from "./patcher";
// @ts-ignore - diff package types may not be available
import { createTwoFilesPatch } from "diff";

export interface AIConfig {
  provider: "openai" | "anthropic" | "gemini" | "custom";
  apiKey?: string;
  model?: string;
  baseUrl?: string;
}

export class AIPatcher {
  private config: AIConfig;

  constructor(config: AIConfig) {
    this.config = config;
  }

  /**
   * Generate a patch using AI
   */
  async generatePatch(
    code: string,
    error: ParsedError,
    language: string = "python"
  ): Promise<PatchResult | null> {
    if (!this.config.apiKey) {
      return null; // No API key, can't use AI
    }

    try {
      const fixedCode = await this.callAI(code, error, language);
      
      if (!fixedCode || fixedCode.trim().length === 0) {
        console.log("AI returned empty code");
        return null; // Invalid response
      }
      
      // Ensure the fixed code is actually different
      if (fixedCode.trim() === code.trim()) {
        console.log("AI returned same code as original");
        return null; // No changes
      }

      // Validate that we got actual code (not just an error message)
      if (fixedCode.length < code.length * 0.5) {
        console.log("AI response too short, might be incomplete");
        // Still try to use it, but log warning
      }

      return {
        patchedCode: fixedCode,
        diff: createTwoFilesPatch(
          `original.${this.getExtension(language)}`,
          `patched.${this.getExtension(language)}`,
          code,
          fixedCode,
          "original",
          "patched"
        ),
        explanation: `🤖 AI (${this.config.provider}) fixed ${error.errorType}: ${error.message}`,
        changesMade: ["AI-generated fix"],
        confidence: 0.9,
      };
    } catch (error) {
      console.error("AI patcher error:", error);
      return null;
    }
  }

  private async callAI(
    code: string,
    error: ParsedError,
    language: string
  ): Promise<string | null> {
    const prompt = this.buildPrompt(code, error, language);

    if (this.config.provider === "openai" || !this.config.provider) {
      return this.callOpenAI(prompt);
    } else if (this.config.provider === "anthropic") {
      return this.callAnthropic(prompt);
    } else if (this.config.provider === "gemini") {
      return this.callGemini(prompt);
    } else if (this.config.provider === "custom" && this.config.baseUrl) {
      return this.callCustomAPI(prompt);
    }

    return null;
  }

  private buildPrompt(code: string, error: ParsedError, language: string): string {
    return `You are an expert ${language} programmer. Fix the following code that has an error.

Error Type: ${error.errorType}
Error Message: ${error.message}
${error.lineNumber ? `Line Number: ${error.lineNumber}` : ""}

Original Code:
\`\`\`${language}
${code}
\`\`\`

CRITICAL INSTRUCTIONS:
1. Fix ALL errors in the code completely
2. Return ONLY the complete, corrected code - nothing else
3. Do NOT include explanations, comments about the fix, or markdown formatting
4. Preserve the original code structure, indentation, and logic
5. Make minimal but complete changes to fix the error
6. Ensure the fixed code is syntactically correct and will execute without errors
7. Return the ENTIRE fixed code, not just the changed parts

Fixed Code (complete code only, no markdown, no explanations):`;
  }

  private async callOpenAI(prompt: string): Promise<string | null> {
    const model = this.config.model || "gpt-4o-mini";
    
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.config.apiKey}`,
        },
        body: JSON.stringify({
          model: model,
          messages: [
            {
              role: "system",
              content: "You are a code fixing assistant. Return only the fixed code, no explanations or markdown formatting.",
            },
            {
              role: "user",
              content: prompt,
            },
          ],
          temperature: 0.1,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("OpenAI API error:", error);
        return null;
      }

      const data = await response.json();
      let fixedCode = data.choices[0]?.message?.content?.trim() || "";

      // Clean up the response
      fixedCode = fixedCode.replace(/^```[\w]*\n?/g, "").replace(/\n?```$/g, "").trim();
      fixedCode = fixedCode.replace(/^(Here's|Here is|The fixed|Fixed code|Corrected code)[:\s]*/i, "").trim();
      const codeBlockMatch = fixedCode.match(/```[\w]*\n([\s\S]*?)\n```/);
      if (codeBlockMatch) {
        fixedCode = codeBlockMatch[1].trim();
      }

      return fixedCode;
    } catch (error) {
      console.error("OpenAI API call failed:", error);
      return null;
    }
  }

  private async callAnthropic(prompt: string): Promise<string | null> {
    const model = this.config.model || "claude-3-haiku-20240307";
    
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": this.config.apiKey!,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: model,
          max_tokens: 2000,
          messages: [
            {
              role: "user",
              content: prompt,
            },
          ],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error("Anthropic API error:", error);
        return null;
      }

      const data = await response.json();
      let fixedCode = data.content[0]?.text?.trim() || "";

      // Clean up the response
      fixedCode = fixedCode.replace(/^```[\w]*\n?/g, "").replace(/\n?```$/g, "").trim();
      fixedCode = fixedCode.replace(/^(Here's|Here is|The fixed|Fixed code|Corrected code)[:\s]*/i, "").trim();
      const codeBlockMatch = fixedCode.match(/```[\w]*\n([\s\S]*?)\n```/);
      if (codeBlockMatch) {
        fixedCode = codeBlockMatch[1].trim();
      }

      return fixedCode;
    } catch (error) {
      console.error("Anthropic API call failed:", error);
      return null;
    }
  }

  private async callGemini(prompt: string): Promise<string | null> {
    const model = this.config.model || "gemini-pro";
    
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.config.apiKey}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: prompt,
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 2000,
            },
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        console.error("Gemini API error:", error);
        return null;
      }

      const data = await response.json();
      let fixedCode = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";

      // Clean up the response - remove markdown code blocks, explanations, etc.
      // Remove markdown code blocks
      fixedCode = fixedCode.replace(/^```[\w]*\n?/g, "").replace(/\n?```$/g, "").trim();
      
      // Remove common prefixes/suffixes that AI might add
      fixedCode = fixedCode.replace(/^(Here's|Here is|The fixed|Fixed code|Corrected code)[:\s]*/i, "").trim();
      fixedCode = fixedCode.replace(/\n*(This|The|Note|Explanation|Fix|Change)[:].*$/is, "").trim();
      
      // Extract code from markdown if still present
      const codeBlockMatch = fixedCode.match(/```[\w]*\n([\s\S]*?)\n```/);
      if (codeBlockMatch) {
        fixedCode = codeBlockMatch[1].trim();
      }

      return fixedCode;
    } catch (error) {
      console.error("Gemini API call failed:", error);
      return null;
    }
  }

  private async callCustomAPI(prompt: string): Promise<string | null> {
    try {
      const response = await fetch(this.config.baseUrl!, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": this.config.apiKey ? `Bearer ${this.config.apiKey}` : "",
        },
        body: JSON.stringify({
          prompt: prompt,
          model: this.config.model,
        }),
      });

      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      let fixedCode = data.response || data.text || data.content || "";

      // Remove markdown code blocks if present
      fixedCode = fixedCode.replace(/^```[\w]*\n?/g, "").replace(/\n?```$/g, "").trim();

      return fixedCode;
    } catch (error) {
      console.error("Custom API call failed:", error);
      return null;
    }
  }

  private getExtension(language: string): string {
    const extensions: Record<string, string> = {
      python: "py",
      javascript: "js",
      typescript: "ts",
      java: "java",
      c: "c",
      cpp: "cpp",
    };
    return extensions[language] || "txt";
  }
}

