import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { EvalPage } from "@/pages/EvalPage";

const result = {
  id: "r1",
  item_id: "i1",
  model: "gemma",
  provider: "lmstudio",
  prompt: "What is 17 × 23?",
  output: "391",
  error_code: null,
  latency_ms: 1200,
  tokens_per_sec: 30,
  auto_score: 1,
  checks: [],
  manual_rating: null,
  judge_score: 4,
  notes: "",
};

function stub() {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/evals/sets") return json([{ id: "s1", name: "Starter", created_at: "2026-10-08T00:00:00Z", item_count: 9 }]);
      if (url === "/api/providers")
        return json([{ name: "lmstudio", base_url: "x", reachable: true, capabilities: {} }]);
      if (url === "/api/providers/lmstudio/models") return json([{ name: "gemma", size_bytes: 1, context_length: 4096 }]);
      if (url === "/api/evals/runs" && method === "POST")
        return json({ id: "run1", set_id: "s1", models: [], judge: null, status: "running", error: null, started_at: "2026-10-08T00:00:00Z", finished_at: null, progress: null });
      if (url.startsWith("/api/evals/runs?")) return json([]);
      if (url === "/api/evals/runs/run1")
        return json({ id: "run1", set_id: "s1", models: [], judge: null, status: "done", error: null, started_at: "2026-10-08T00:00:00Z", finished_at: null, progress: null, results: [result] });
      if (url.startsWith("/api/evals/results/")) return json({ ...result, manual_rating: "good" });
      return json([]);
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Evaluate page", () => {
  it("starts a run with the picked models and rates an answer", async () => {
    const calls = stub();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <EvalPage />
      </QueryClientProvider>,
    );
    // the search filters the lists; a ticked model shows as a chip that can take it out again
    fireEvent.change(await screen.findByRole("searchbox", { name: "Search models" }), { target: { value: "zzz" } });
    await waitFor(() => expect(screen.queryByRole("checkbox", { name: "gemma" })).not.toBeInTheDocument());
    fireEvent.change(screen.getByRole("searchbox", { name: "Search models" }), { target: { value: "GEM" } });
    fireEvent.click(await screen.findByRole("checkbox", { name: "gemma" }));
    expect(screen.getByText("1 model chosen")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove gemma" }));
    expect(screen.getByRole("checkbox", { name: "gemma" })).not.toBeChecked();
    fireEvent.click(screen.getByRole("checkbox", { name: "gemma" }));
    expect(screen.getByText(/use its 1–5 score only as a hint/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Start with 1 models" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/evals/runs" && c.method === "POST")).toBe(true));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({
      set_id: "s1",
      targets: [{ provider: "lmstudio", model: "gemma" }],
      judge: null,
      pivot_lang: "",
    });
    expect(await screen.findByText("Judge (unreliable): 4/5")).toBeInTheDocument();
    expect(screen.getByText("Checks passed: 100%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Good" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PUT")).toBe(true));
    expect(calls.find((c) => c.method === "PUT")?.body).toEqual({ manual_rating: "good", notes: "" });
  });
});
