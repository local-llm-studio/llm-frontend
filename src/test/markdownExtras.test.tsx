import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { Markdown } from "@/components/chat/Markdown";
import { prepareMath } from "@/lib/mathText";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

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

const mermaidRender = vi.fn();
vi.mock("mermaid", () => ({ default: { initialize: vi.fn(), render: (...a: unknown[]) => mermaidRender(...a) } }));

describe("diagrams in answers (Phase 11 item 81)", () => {
  it("draws a mermaid block, and the code is one click away", async () => {
    mermaidRender.mockResolvedValue({ svg: '<svg data-testid="drawn"><text>A</text></svg>' });
    render(<Markdown text={"```mermaid\ngraph TD; A-->B\n```"} />);
    expect(await screen.findByTestId("drawn", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(mermaidRender.mock.calls[0][1]).toBe("graph TD; A-->B");
    fireEvent.click(screen.getByRole("button", { name: "Show code" }));
    expect(screen.getByText("graph TD; A-->B")).toBeInTheDocument();
  });

  it("shows the code and the error when the diagram does not parse", async () => {
    mermaidRender.mockRejectedValue(new Error("Parse error on line 1"));
    render(<Markdown text={"```mermaid\nnot a diagram\n```"} />);
    expect(await screen.findByText(/could not be drawn: Parse error on line 1/, {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.getByText("not a diagram")).toBeInTheDocument();
  });
});
