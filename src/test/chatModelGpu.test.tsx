import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ChatSettingsPanel } from "@/components/chat/ChatSettingsPanel";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";

const GB = 1024 ** 3;
const CHAT = {
  id: "c1", kind: "chat", title: "t", system_prompt: "", provider: "ollama", model: "qwen3:8b", params: {}, messages: [],
  pinned: false, use_corrections: true, use_knowledge: false, agent_mode: false, use_memory: true, pivot_lang: "",
  agent_grants: null, summary: null, summary_upto_id: null, tags: [], ai_id: null, ai_version_id: null,
};

function stub(model: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/chats/c1") return json({ ...CHAT, model });
      if (url.endsWith("/models"))
        return json([{ name: "qwen3:8b", size_bytes: 5.2 * GB }, { name: "qwen3:4b", size_bytes: 2.6 * GB }]);
      if (url === "/api/system") return json({ gpu: { status: "ok", vram_total_bytes: 4 * GB }, disks: [] });
      if (url === "/api/providers") return json([{ name: "ollama", reachable: true, capabilities: { context_per_request: true } }]);
      if (url === "/api/myai") return json({ root: "", items: [] });
      if (url.endsWith("/agent")) return json({ available: true, reason: null });
      if (url === "/api/translate") return json({ installed: false, downloaded: false, download: { state: "missing" } });
      return json({});
    }),
  );
}

function renderPanel() {
  act(() => useUi.setState({ selectedChatId: "c1" }));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ChatSettingsPanel />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("chat model and the graphics memory", () => {
  it("warns when the chosen model is bigger than the GPU's memory", async () => {
    stub("qwen3:8b");
    renderPanel();
    expect(await screen.findByText(/Bigger than this PC's graphics memory/)).toBeInTheDocument();
  });

  it("says nothing when the model fits", async () => {
    stub("qwen3:4b");
    renderPanel();
    await screen.findByRole("option", { name: "qwen3:4b" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText(/Bigger than this PC's graphics memory/)).not.toBeInTheDocument();
  });
});
