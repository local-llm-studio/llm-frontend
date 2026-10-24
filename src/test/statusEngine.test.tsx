import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { StatusBar } from "@/components/shell/StatusBar";
import i18n from "@/i18n";
import { useUi } from "@/stores/ui";

// GPU, RAM and voice readouts are not what this test is about
vi.mock("@/components/shell/ResourceReadouts", () => ({ ResourceReadouts: () => null }));

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function stub(engine: "builtin" | "provider", llama: object) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/chats/c1") return json({ id: "c1", kind: "chat", messages: [], ai_id: "a1", provider: null, model: "eco" });
      if (url === "/api/settings") return json({ values: { "myai.engine": engine }, data_dir: "" });
      if (url === "/api/providers") return json([{ name: "lmstudio", reachable: false, capabilities: {} }]);
      if (url === "/api/llama/status") return json(llama);
      if (url === "/api/agent") return json({ settings: { enabled: false } });
      return json([]);
    }),
  );
}

function renderBar() {
  useUi.setState({ selectedChatId: "c1" });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <StatusBar />
    </QueryClientProvider>,
  );
}

const LLAMA = { installed: true, running: true, model: "eco-run-002-F16", version: "b11518", bytes: 1, download: { state: "idle", bytes: 0, total: 0, error: null } };

describe("status bar for a My AI on the engine in the app", () => {
  it("shows the engine instead of LM Studio, and the model it has loaded", async () => {
    stub("builtin", LLAMA);
    renderBar();
    expect(await screen.findByText("In the app (llama.cpp) ready")).toBeInTheDocument();
    expect(await screen.findByText(/eco-run-002-F16/)).toBeInTheDocument();
    expect(screen.queryByText(/not reachable/)).not.toBeInTheDocument();
  });

  it("says where to download it when it is missing", async () => {
    stub("builtin", { ...LLAMA, installed: false, running: false, model: null });
    renderBar();
    expect(await screen.findByText(/not downloaded \(Settings › My AI\)/)).toBeInTheDocument();
  });
});
