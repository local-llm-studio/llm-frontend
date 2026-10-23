import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice } from "@/api/voices";
import { CerTest } from "@/components/voicestudio/CerTest";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const run = (model: string, cer: number) => ({
  id: `r-${model}`,
  voice_id: "v1",
  model,
  language: "",
  status: "done",
  cer,
  takes: 2,
  seconds: 7,
  device: "cpu",
  error: null,
  results: [{ take_id: "t1", text: "ສະບາຍດີ", heard: "ສະບາຍ", cer: 0.286, seconds: 3 }],
  created_at: "2026-10-23T10:00:00",
});

describe("CER test", () => {
  it("lists tests side by side and starts one with the chosen model", async () => {
    const calls: { url: string; method: string; body?: string }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
        if (url === "/api/voices/v1/cer" && !init?.method)
          return new Response(JSON.stringify({ takes: 2, runs: [run("lao-buzzasr", 0.12), run("large-v3", 0.95)], progress: null }));
        return new Response(JSON.stringify(run("small", 0.5)));
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CerTest voice={{ id: "v1" } as Voice} />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("12%")).toBeInTheDocument();
    expect(screen.getByText("95%")).toBeInTheDocument();
    expect(screen.getAllByText("3.5 s per take")).toHaveLength(2);
    fireEvent.change(screen.getByRole("combobox", { name: "Speech model" }), { target: { value: "large-v3" } });
    fireEvent.click(screen.getByRole("button", { name: "Run the test" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")?.body).toBe(JSON.stringify({ model: "large-v3", language: "" })));
  });
});
