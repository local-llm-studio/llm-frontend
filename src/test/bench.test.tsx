import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { BenchCard, isReady } from "@/components/settings/BenchCard";
import i18n from "@/i18n";

const run = (o: object) => ({
  id: "r1", provider: "lmstudio", model: "qwen3-8b", status: "finished", passed: 17, total: 20, error: null,
  started_at: "2026-10-16T10:00:00Z", finished_at: "2026-10-16T10:10:00Z",
  results: [{ id: "list", passed: true, reason: "ok", steps: 1, seconds: 3, answer: "" },
    { id: "grep", passed: false, reason: "the answer does not mention sea.txt", steps: 2, seconds: 5, answer: "" }],
  ...o,
});

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("readiness test card", () => {
  it("lists runs with their score and Ready / Not ready, and starts a run for the chosen model", async () => {
    const calls: { url: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : null });
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (url === "/api/agent/bench" && init?.method === "POST") return json({ id: "r3" });
        if (url === "/api/agent/bench")
          return json({ runs: [run({}), run({ id: "r2", model: "gemma", passed: 9 })], progress: null, ready_ratio: 0.8, tasks: Array(20).fill("t") });
        if (url === "/api/providers/lmstudio/models") return json([{ name: "qwen3-8b", size_bytes: 1, context_length: 1 }]);
        return json({});
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BenchCard />
      </QueryClientProvider>,
    );
    const history = await screen.findByRole("list", { name: "Earlier tests" });
    const [first, second] = within(history).getAllByRole("listitem");
    expect(first).toHaveTextContent("17/20 passed");
    expect(within(first).getByText("Ready")).toBeInTheDocument();
    expect(within(second).getByText("Not ready")).toBeInTheDocument();
    expect(first).toHaveTextContent("the answer does not mention sea.txt");
    fireEvent.change(await screen.findByRole("combobox", { name: "Model" }), { target: { value: "qwen3-8b" } });
    fireEvent.click(screen.getByRole("button", { name: "Run the test" }));
    await waitFor(() => expect(calls.find((c) => c.body && c.url === "/api/agent/bench")?.body).toEqual({ provider: "lmstudio", model: "qwen3-8b" }));
  });

  it("a finished test can be deleted; a running one has no Delete", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (url === "/api/agent/bench") return json({ runs: [run({}), run({ id: "r2", status: "running" })], progress: null, ready_ratio: 0.8, tasks: [] });
        return json({ deleted: "r1" });
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <BenchCard />
      </QueryClientProvider>,
    );
    const history = await screen.findByRole("list", { name: "Earlier tests" });
    const [first, second] = within(history).getAllByRole("listitem");
    expect(within(second).queryByRole("button", { name: "Delete" })).toBeNull();
    fireEvent.click(within(first).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(calls).toContainEqual({ url: "/api/agent/bench/r1", method: "DELETE" }));
  });

  it("ready needs a finished run at or above the ratio", () => {
    expect(isReady(run({}) as never, 0.8)).toBe(true); // 17/20 = 0.85
    expect(isReady(run({ passed: 16 }) as never, 0.8)).toBe(true); // exactly 0.8
    expect(isReady(run({ passed: 15 }) as never, 0.8)).toBe(false); // 0.75
    expect(isReady(run({ passed: 20, status: "cancelled" }) as never, 0.8)).toBe(false);
  });
});
