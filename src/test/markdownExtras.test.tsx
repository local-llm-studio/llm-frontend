import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown } from "@/components/chat/Markdown";
import { prepareMath } from "@/lib/mathText";

describe("math in answers (Phase 11 item 80)", () => {
  it("draws inline and block formulas with KaTeX", () => {
    const { container } = render(<Markdown text={"Area: $\\pi r^2$\n\n$$\\sum_{i=1}^{n} i$$"} />);
    expect(container.querySelectorAll(".katex").length).toBe(2);
    expect(container.querySelector(".katex-display")).not.toBeNull();
  });

  it("turns \\( \\) and \\[ \\] into formulas, but not inside code", () => {
    expect(prepareMath("a \\(x+1\\) b \\[y\\]")).toBe("a $x+1$ b $$y$$");
    expect(prepareMath("`\\(x\\)` and ```\n\\[y\\]\n```")).toBe("`\\(x\\)` and ```\n\\[y\\]\n```");
  });

  it("keeps prices as text", () => {
    expect(prepareMath("It costs $5 and $10.50 each, or $1,000.")).toBe("It costs \\$5 and \\$10.50 each, or \\$1,000.");
    expect(prepareMath("$2x$ and $x^2$")).toBe("$2x$ and $x^2$");
    const { container } = render(<Markdown text="Pay $5 now and $10 later" />);
    expect(container.querySelector(".katex")).toBeNull();
    expect(container.textContent).toContain("Pay $5 now and $10 later");
  });

  it("shows a broken formula as its source, never as HTML or a link", () => {
    const { container } = render(<Markdown text={"$\\frac{1}{$ and $\\href{javascript:alert(1)}{x}$"} />);
    expect(container.querySelector("a[href^='javascript']")).toBeNull();
    expect(container.textContent).toContain("\\frac{1}{");
  });
});
