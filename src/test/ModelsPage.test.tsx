import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import { ModelsPage } from "@/pages/ModelsPage";

const GB = 1024 ** 3;
const caps = (o: object) => ({
  can_pull: true,
  can_delete: true,
  can_list_loaded: true,
  can_unload: true,
  can_cancel_pull: true,
  context_per_request: true,
  embeddings: true,
  tool_calling: false,
  ...o,
});

type Call = { url: string; method: string; body: unknown };

function stubApi(opts: { free?: number; pulls?: unknown[] } = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { "content-type": "application/json" } });
      if (url === "/api/providers")
        return json([
          { name: "ollama", base_url: "http://localhost:11434", reachable: true, capabilities: caps({}) },
          {
            name: "lmstudio",
            base_url: "http://localhost:1234",
            reachable: true,
            capabilities: caps({ can_delete: false, can_cancel_pull: false }),
          },
        ]);
      if (url === "/api/providers/ollama/models")
        return json([
          { name: "a:1b", size_bytes: 2 * GB, context_length: null },
          { name: "b:7b", size_bytes: 5 * GB, context_length: null },
        ]);
      if (url === "/api/providers/ollama/loaded") return json(["a:1b"]);
      if (url.startsWith("/api/providers/lmstudio/")) return json([]);
      if (url === "/api/pulls") return json(opts.pulls ?? []);
      if (url === "/api/system")
        return json({
          cpu: { status: "unavailable", reason: "x" },
          ram: { status: "unavailable", reason: "x" },
          gpu: { status: "unavailable", reason: "x" },
          voice: { status: "unavailable", reason: "x" },
          disks: [{ label: "ollama", path: "E:\\ollama", status: "ok", drive: "E:\\", total_bytes: 900 * GB, free_bytes: opts.free ?? 500 * GB }],
        });
      return json({ ok: true });
    }),
  );
  return calls;
}

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ModelsPage />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Models page", () => {
  it("lists models with size and loaded state, unloads and deletes after confirming", async () => {
    const calls = stubApi();
    renderPage();
    const row = (await screen.findByText("a:1b")).closest("tr")!;
    expect(within(row).getByText("2 GB")).toBeInTheDocument();
    expect(await within(row).findByText("Loaded")).toBeInTheDocument();

    fireEvent.click(within(row).getByRole("button", { name: "Unload" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/providers/ollama/unload")).toBe(true));
    expect(calls.find((c) => c.url === "/api/providers/ollama/unload")?.body).toEqual({ model: "a:1b" });

    const other = screen.getByText("b:7b").closest("tr")!;
    expect(within(other).queryByRole("button", { name: "Unload" })).toBeNull();
    fireEvent.click(within(other).getByRole("button", { name: "Delete" }));
    expect(calls.some((c) => c.url.endsWith("/models/delete"))).toBe(false); // needs confirmation
    fireEvent.click(within(other).getByRole("button", { name: "Delete for good" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/providers/ollama/models/delete")).toBe(true));
  });

  it("starts a download and warns when the drive is low on space", async () => {
    const calls = stubApi({ free: 4 * GB });
    renderPage();
    expect(await screen.findByText(/Only 4 GB free/)).toBeInTheDocument();
    fireEvent.change(screen.getByRole("textbox", { name: "Model name" }), { target: { value: " qwen3:4b " } });
    fireEvent.click(screen.getByRole("button", { name: "Download" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/providers/ollama/pull")).toBe(true));
    expect(calls.find((c) => c.url === "/api/providers/ollama/pull")?.body).toEqual({ model: "qwen3:4b" });
  });

  it("shows progress and warns when the rest does not fit", async () => {
    stubApi({
      free: 1 * GB,
      pulls: [
        {
          id: "j1",
          provider: "ollama",
          model: "big:70b",
          can_cancel: true,
          status: "running",
          completed: 1 * GB,
          total: 40 * GB,
          error: null,
          started_at: "2026-10-08T00:00:00Z",
        },
      ],
    });
    renderPage();
    expect(await screen.findByText("1 of 40 GB")).toBeInTheDocument();
    expect(screen.getByText(/larger than the free space/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });

  it("hides actions the provider does not support", async () => {
    stubApi();
    renderPage();
    await screen.findByText("a:1b");
    fireEvent.change(screen.getByRole("combobox", { name: "Provider" }), { target: { value: "lmstudio" } });
    await waitFor(() => expect(screen.queryByRole("button", { name: "Delete" })).toBeNull());
  });
});
