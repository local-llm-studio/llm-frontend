import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MostLiked, mostLiked } from "@/components/chat/MostLiked";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const row = (provider: string, model: string, good: number, bad: number) => ({
  provider, model, good, bad, replies: good + bad, prompt_tokens: 0, completion_tokens: 0, avg_tokens_per_sec: null, avg_duration_ms: null, errors: 0,
});
const rows = [
  row("ollama", "a:1b", 4, 4), // 50%
  row("ollama", "b:4b", 8, 2), // 80%
  row("ollama", "c:7b", 3, 0), // 100% but only 3 rated
  row("ollama", "gone:9b", 10, 0), // not installed any more
  row("lmstudio", "qwen3-4b", 9, 0), // another provider
];

describe("the most liked model", () => {
  it("is the installed model of the provider with the best share of 👍, with enough ratings", () => {
    expect(mostLiked(rows, "ollama", ["a:1b", "b:4b", "c:7b"])).toEqual({ model: "b:4b", share: 80, rated: 10 });
    expect(mostLiked(rows, "ollama", ["a:1b"])).toEqual({ model: "a:1b", share: 50, rated: 8 });
    expect(mostLiked(rows, "lmstudio", [])).toBeNull();
  });

  it("is offered when it is not the chat's model", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ models: rows, days: [], total: rows[0] }))));
    const onUse = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MostLiked provider="ollama" model="a:1b" installed={["a:1b", "b:4b"]} onUse={onUse} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Most 👍 in your chats: b:4b (80% of 10 rated)")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use it" }));
    expect(onUse).toHaveBeenCalledWith("b:4b");
  });
});
