import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { AIExport } from "@/api/myai";
import { SmallerCopy } from "@/components/myai/SmallerCopy";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const EXPORT = (over: Partial<AIExport>): AIExport => ({
  run: "run-002", file: "eco-run-002-F16.gguf", bytes: 8e9, base_model: "b", measured: null, ollama_model: null,
  quantization: "f16", from_run: null, registered: true, duplicate_of: null, ...over,
});

function stub() {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url.endsWith("/quantize")) return json({ state: "running", ai_id: "a1", run: "run-002", quant: "q4_k_m" });
      return json({ state: "idle" });
    }),
  );
  return calls;
}

function renderCopy(exports: AIExport[]) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SmallerCopy aiId="a1" run="run-002" exports={exports} disabled={false} />
    </QueryClientProvider>,
  );
}

describe("a smaller copy of a trained model", () => {
  it("offers Q4_K_M for an F16 model and shows that it is being made", async () => {
    const calls = stub();
    renderCopy([EXPORT({})]);
    expect(screen.getByRole("combobox", { name: "Size of the copy" })).toHaveValue("q4_k_m");
    fireEvent.click(screen.getByRole("button", { name: "Make a smaller copy" }));
    await waitFor(() =>
      expect(calls).toContainEqual({ url: "/api/myai/a1/runs/run-002/quantize", method: "POST", body: { quant: "q4_k_m" } }),
    );
    expect(await screen.findByText(/Making the smaller copy/)).toBeInTheDocument();
  });

  it("lists the copies, and offers nothing for a model that is already small", () => {
    stub();
    renderCopy([EXPORT({ quantization: "q4_k_m" }), EXPORT({ run: "run-002-q8", quantization: "q8_0", from_run: "run-002", registered: false })]);
    expect(screen.getByText("Q8_0 copy")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Register" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Make a smaller copy" })).not.toBeInTheDocument();
  });
});
