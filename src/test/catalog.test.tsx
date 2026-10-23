import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { CatalogCard, inCategory } from "@/components/models/CatalogCard";
import { useUi } from "@/stores/ui";
import i18n from "@/i18n";

function stub() {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/catalog?provider=lmstudio")
        return json({
          reachable: true,
          quantization: "Q4_K_M",
          models: [
            { repo: "Qwen/Qwen3-4B-GGUF", name: "Qwen3 4B", kind: "chat", size: 2_497_280_256, license: "apache-2.0", tags: ["tools"], installed: false },
            { repo: "unsloth/gemma-4-E2B-it-GGUF", name: "Gemma 4 E2B", kind: "chat", size: 3e9, license: "apache-2.0", tags: [], installed: true },
            { repo: "aisingapore/SEA-8B", name: "SEA-LION 8B", kind: "chat", size: 4_920_735_840, license: "llama3.1", tags: ["sea", "large"], installed: false },
          ],
        });
      if (url === "/api/system")
        return json({ gpu: { status: "ok", name: "x", vram_total_bytes: 4 * 1024 ** 3 }, disks: [{ label: "lmstudio", path: "E:/Models", status: "ok", drive: "E:", total_bytes: 1, free_bytes: 500 * 1024 ** 3 }] });
      if (url.startsWith("/api/catalog/search")) return json([{ repo: "unsloth/gemma-4-E2B-it-GGUF", downloads: 385068, likes: 9, kind: "chat", license: "apache-2.0" }]);
      if (url.startsWith("/api/catalog/files"))
        return json({ repo: "unsloth/gemma-4-E2B-it-GGUF", license: "apache-2.0", vision: true, default: "Q4_K_M", files: [{ quantization: "Q4_K_M", size: 3e9 }, { quantization: "Q8_0", size: 5e9 }] });
      if (url === "/api/catalog/download") return json({ id: "j1", status: "running" });
      return json({});
    }),
  );
  return calls;
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("model catalog", () => {
  it("downloads a recommended model with one click and warns when it is bigger than the GPU", async () => {
    const calls = stub();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <CatalogCard provider="lmstudio" />
      </QueryClientProvider>,
    );
    const qwen = (await screen.findByText("Qwen3 4B")).closest("li")!;
    expect(within(qwen).getByText("Tools (Agent mode)")).toBeInTheDocument();
    const gemma = screen.getByText("Gemma 4 E2B").closest("li")!;
    expect(within(gemma).getByText("Installed")).toBeInTheDocument();
    expect(within(gemma).queryByRole("button", { name: "Download" })).toBeNull();
    const sea = screen.getByText("SEA-LION 8B").closest("li")!;
    expect(await within(sea).findByText(/run partly on the CPU/)).toBeInTheDocument();
    expect(calls.some((c) => c.url.startsWith("/api/catalog/search"))).toBe(false); // nothing sent until Search
    fireEvent.click(within(qwen).getByRole("button", { name: "Download" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/catalog/download")).toBe(true));
    expect(calls.find((c) => c.url === "/api/catalog/download")?.body).toEqual({ provider: "lmstudio", repo: "Qwen/Qwen3-4B-GGUF" });

    fireEvent.change(screen.getByLabelText("Search Hugging Face"), { target: { value: "gemma 4" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    fireEvent.click(await screen.findByRole("button", { name: "Choose size…" }));
    fireEvent.change(await screen.findByLabelText("File (quantization)"), { target: { value: "Q8_0" } });
    const results = screen.getByLabelText("Search results");
    fireEvent.click(within(results).getByRole("button", { name: "Download" }));
    await waitFor(() =>
      expect(calls.filter((c) => c.url === "/api/catalog/download").at(-1)?.body).toEqual({
        provider: "lmstudio",
        repo: "unsloth/gemma-4-E2B-it-GGUF",
        quantization: "Q8_0",
      }),
    );
  });

  it("filters the recommended models by what they are for; pictures and video point to their setup", async () => {
    stub();
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <CatalogCard provider="lmstudio" />
      </QueryClientProvider>,
    );
    const list = await screen.findByRole("list", { name: "Recommended models" });
    await within(list).findByText("Qwen3 4B");
    fireEvent.click(screen.getByRole("button", { name: "Languages (Lao, Thai)" }));
    expect(screen.getByText("SEA-LION 8B")).toBeInTheDocument();
    expect(screen.queryByText("Qwen3 4B")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Making videos" }));
    expect(screen.queryByText("SEA-LION 8B")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open the Video page" }));
    expect(useUi.getState().page).toBe("video");
  });

  it("knows each category", () => {
    const m = (tags: string[], kind = "chat") => ({ repo: "a/b", name: "x", kind, size: 1, license: null, tags, installed: false }) as never;
    expect(inCategory(m(["code", "large"]), "code")).toBe(true);
    expect(inCategory(m(["tools"]), "agent")).toBe(true);
    expect(inCategory(m(["th"]), "languages")).toBe(true);
    expect(inCategory(m(["multilingual"], "embedding"), "languages")).toBe(false); // an embedding model is only under Knowledge
    expect(inCategory(m([], "embedding"), "embedding")).toBe(true);
    expect(inCategory(m(["vision"]), "small")).toBe(false);
  });
});
