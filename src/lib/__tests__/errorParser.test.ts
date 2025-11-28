import { describe, expect, it } from "vitest";
import { ErrorParser } from "../errorParser";

describe("ErrorParser", () => {
  it("extracts error type and line information from traceback", () => {
    const parser = new ErrorParser();
    const stderr = `
Traceback (most recent call last):
  File "script.py", line 2, in <module>
    print(numbers[8])
IndexError: list index out of range
`.trim();

    const result = parser.parse(stderr, "numbers = [1]\\nprint(numbers[8])");

    expect(result).toBeTruthy();
    expect(result?.errorType).toBe("IndexError");
    expect(result?.lineNumber).toBe(2);
    expect(result?.message).toBe("list index out of range");
  });
});

