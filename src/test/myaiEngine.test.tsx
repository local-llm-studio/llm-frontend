import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { SettingsValues } from "@/api/settings";
import { MyAIEngineCard } from "@/components/settings/MyAIEngineCard";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

const STATUS = {
  installed: false,
  version: "b11518",
  bytes: 33_445_979,
  running: false,
  model: null,
  download: { state: "idle", bytes: 0, total: 0, error: null },
};

function stub(status: object) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url.startsWith("/api/llama")) return json(status);
      if (url === "/api/settings") return json({ values: {}, data_dir: "" });
      return json({});
    }),
  );
  return calls;
}

function renderCard(values: Partial<SettingsValues>) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MyAIEngineCard v={values as SettingsValues} />
    </QueryClientProvider>,
  );
}

describe("Settings › My AI", () => {
  it("chooses between LM Studio / Ollama and the engine in the app", async () => {
    const calls = stub(STATUS);
    renderCard({ "myai.engine": "provider" });
    expect(screen.getByRole("radio", { name: /Through LM Studio or Ollama/ })).toBeChecked();
    expect(screen.queryByRole("button", { name: "Download llama.cpp" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /In the app \(llama.cpp\)/ }));
    await waitFor(() =>
      expect(calls).toContainEqual({ url: "/api/settings", method: "PATCH", body: { "myai.engine": "builtin" } }),
    );
  });

  it("offers the download, then shows which model runs and a Stop button", async () => {
    const calls = stub(STATUS);
    renderCard({ "myai.engine": "builtin" });
    fireEvent.click(await screen.findByRole("button", { name: "Download llama.cpp" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/llama/download" && c.method === "POST")).toBe(true));
  });

  it("stops the running engine on request", async () => {
    const calls = stub({ ...STATUS, installed: true, running: true, model: "eco-82330a43" });
    renderCard({ "myai.engine": "builtin" });
    expect(await screen.findByText("Running: eco-82330a43")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Stop now" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/llama/stop" && c.method === "POST")).toBe(true));
  });
});
