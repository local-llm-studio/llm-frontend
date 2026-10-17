import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { matchPrompts, type SavedPrompt } from "@/api/prompts";
import { pickerKey, PromptPicker, slashQuery } from "@/components/chat/PromptPicker";
import { PromptsCard } from "@/components/settings/PromptsCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const P = (id: string, title: string, text: string): SavedPrompt => ({ id, title, text, updated_at: "" });
const LIB = [P("1", "Translate to Lao", "Translate into Lao:"), P("2", "Polite email", "Write a polite email")];

describe("prompt library (Phase 12 item 95)", () => {
  it("opens with / at the start, filters by every word, and moves with the keys", () => {
    expect(slashQuery("/tra")).toBe("tra");
    expect(slashQuery("hello /x")).toBeNull();
    expect(slashQuery("/a\nb")).toBeNull();
    expect(matchPrompts(LIB, "lao trans").map((p) => p.id)).toEqual(["1"]);
    expect(matchPrompts(LIB, "").length).toBe(2);
    expect(pickerKey("ArrowDown", 0, 2)).toBe(1);
    expect(pickerKey("ArrowDown", 1, 2)).toBe(1);
    expect(pickerKey("ArrowUp", 0, 2)).toBe(0);
    expect(pickerKey("Enter", 0, 2)).toBe("pick");
    expect(pickerKey("Enter", 0, 0)).toBe("close");
    expect(pickerKey("a", 0, 2)).toBeNull();
  });

  it("draws the list, marks the active row and picks on click", () => {
    const onPick = vi.fn();
    render(<PromptPicker items={LIB} total={2} active={1} onPick={onPick} />);
    expect(screen.getByRole("option", { name: /Polite email/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("option", { name: /Translate to Lao/ }));
    expect(onPick).toHaveBeenCalledWith(LIB[0]);
    render(<PromptPicker items={[]} total={0} active={0} onPick={onPick} />);
    expect(screen.getByText(/No saved prompts yet/)).toBeInTheDocument();
  });

  it("closes with the x in its header", () => {
    const onClose = vi.fn();
    render(<PromptPicker items={LIB} total={2} active={0} onPick={vi.fn()} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("adds a prompt in Settings", async () => {
    const bodies: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        if (init?.method === "POST") bodies.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(init?.method === "POST" ? P("3", "x", "y") : []));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PromptsCard />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add a prompt" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Summary" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Prompt" }), { target: { value: "Summarize in 3 points:" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(bodies[0]).toEqual({ title: "Summary", text: "Summarize in 3 points:" }));
  });
});
