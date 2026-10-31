import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Stats } from "@/api/stats";
import i18n from "@/i18n";
import { StatsPage } from "@/pages/StatsPage";

const row = { prompt_tokens: 40, completion_tokens: 60, avg_tokens_per_sec: 30, avg_duration_ms: 2000, errors: 0 };
const stats: Stats = {
  models: [{ provider: "ollama", model: "a:1b", replies: 2, ...row, good: 3, bad: 1 }],
  days: [
    { day: "2026-10-01", replies: 2, ...row },
    { day: "2026-10-02", replies: 1, ...row, completion_tokens: 6 },
  ],
  total: { replies: 3, ...row },
};

function stub() {
  const calls: { url: string; method: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET" });
      return new Response(JSON.stringify(init?.method === "DELETE" ? { cleared: 3 } : stats));
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Stats page", () => {
  it("shows per-model and per-day numbers, filters by date and clears after confirming", async () => {
    const calls = stub();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <StatsPage />
      </QueryClientProvider>,
    );
    const model = (await screen.findByText("a:1b")).closest("tr")!;
    expect(within(model).getByText("Ollama", { exact: false })).toBeInTheDocument();
    expect(within(model).getByText("2 s")).toBeInTheDocument();
    expect(within(model).getByText("👍 3 · 👎 1 (75%)")).toBeInTheDocument();
    expect(screen.getByText("1 replies · 6 tokens")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-10-02" } });
    await waitFor(() => expect(calls.some((c) => c.url === "/api/stats?date_from=2026-10-02")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Clear stats" }));
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
  });
});
