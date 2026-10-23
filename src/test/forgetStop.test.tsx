import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MyAI, TrainRun } from "@/api/myai";
import { ForgettingCheck } from "@/components/myai/TrainingExtras";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("forgetting check", () => {
  it("can be stopped while it runs", async () => {
    const calls: { url: string; method: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET" });
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (url === "/api/providers/lmstudio/models") return json([{ name: "eco@q8_0" }]);
        if (url === "/api/myai/a1/runs/run-001/forgetting") return json({ eval_run_id: "e1", set_id: "s1" });
        if (url === "/api/evals/runs/e1/forgetting")
          return json({ status: "running", targets: [{ provider: "lmstudio", model: "eco@q8_0" }, { provider: "lmstudio", model: "eco@f16" }], table: {}, drops: [], warn_points: 10, items: 15 });
        return json({ cancelled: true });
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <ForgettingCheck ai={{ id: "a1", versions: [] } as unknown as MyAI} run={{ run: "run-001", exported: true } as TrainRun} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByText("Forgetting check", { exact: false }));
    await screen.findByRole("option", { name: "eco@q8_0" });
    fireEvent.change(screen.getAllByRole("combobox")[1], { target: { value: "eco@q8_0" } });
    fireEvent.click(screen.getByRole("button", { name: "Run the check" }));
    fireEvent.click(await screen.findByRole("button", { name: "Stop" }));
    await waitFor(() => expect(calls).toContainEqual({ url: "/api/evals/runs/e1/cancel", method: "POST" }));
  });
});
