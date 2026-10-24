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

function stub(chat: { agent_mode: boolean; folder_id: string | null }, enabled: boolean) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/chats/c1") return json({ id: "c1", kind: "chat", messages: [], ...chat });
      if (url === "/api/agent") return json({ settings: { enabled } });
      if (url === "/api/folders") return json([{ id: "f1", name: "Farm", root_path: "E:/work" }]);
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

describe("status bar: project folder (T-20b)", () => {
  it("shows that the AI may use the project folder, with its path, while Agent mode is off", async () => {
    stub({ agent_mode: false, folder_id: "f1" }, true);
    renderBar();
    expect(await screen.findByText("Project folder")).toHaveAttribute("title", expect.stringContaining("E:/work"));
  });

  it("is not shown with the Agent master switch off", async () => {
    stub({ agent_mode: false, folder_id: "f1" }, false);
    renderBar();
    await screen.findByRole("status");
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("Project folder")).not.toBeInTheDocument();
  });
});
