import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { codeLanguage, languageName, useCodeTokens } from "@/lib/codeColors";

describe("code coloured like VS Code", () => {
  it("closes a Python docstring: the code after it is coloured as code again", async () => {
    const code = 'def f():\n    """Free memory."""\n    while True:\n        pass  # note';
    const { result } = renderHook(() => useCodeTokens(code, "python"));
    await waitFor(() => expect(result.current).not.toBeNull(), { timeout: 10_000 });
    const colour = (text: string) => result.current!.flat().find((t) => t.content.trim() === text)?.color;
    expect(colour('"""Free memory."""')).toBe("#CE9178"); // a string
    expect(colour("while")).toBe("#C586C0"); // a keyword again, not still the string
    expect(colour("# note")).toBe("#6A9955"); // a comment
  });

  it("knows the names written after ``` and the ones VS Code puts on copied code", () => {
    expect(codeLanguage("py")).toBe("python");
    expect(codeLanguage("typescriptreact")).toBe("tsx");
    expect(codeLanguage("brainfuck")).toBeNull();
    expect(languageName("shellscript")).toBe("bash");
    expect(languageName("plaintext")).toBe("");
    expect(languageName("cobol")).toBe("cobol"); // kept, shown plain
  });
});
