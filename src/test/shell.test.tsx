import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/shell/Header";
import { Rail } from "@/components/shell/Rail";
import i18n from "@/i18n";
import { SettingsPage } from "@/pages/SettingsPage";
import { useUi } from "@/stores/ui";

function stub(agentEnabled: boolean) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/settings") return json({ values: { "ui.theme": "dark", "ui.language": "en" }, data_dir: "C:/d" });
      if (url === "/api/agent")
        return json({ elevated: false, settings: { enabled: agentEnabled, roots: [], apps: [], policy: { T0: "ask", T1: "ask", T2: "ask" }, max_steps: 8, run_command: false, web_fetch: false }, protected: [], approval_seconds: 120, tools: [], extra: { installed: true, install_command: "" } });
      if (url.startsWith("/api/agent/calls")) return json({ items: [], total: 0 });
      return json({});
    }),
  );
}

function renderShell(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => act(() => useUi.setState({ page: "chat", mode: "chat", lastPage: { chat: "chat", lab: "compare" } })));
afterEach(() => vi.unstubAllGlobals());

describe("modes", () => {
  it("shows only the current mode's pages and remembers the last page of each mode", async () => {
    stub(false);
    renderShell(
      <>
        <Header />
        <Rail />
      </>,
    );
    const nav = screen.getByRole("navigation");
    expect(within(nav).getByRole("button", { name: "Knowledge" })).toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: "Evaluate models" })).toBeNull();
    fireEvent.click(within(nav).getByRole("button", { name: "Memory" }));
    fireEvent.click(screen.getByRole("tab", { name: "AI Lab" }));
    expect(useUi.getState().page).toBe("compare");
    expect(within(nav).getByRole("button", { name: "Evaluate models" })).toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: "Knowledge" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Chat" }));
    expect(useUi.getState().page).toBe("memory");
    expect(screen.queryByText("Agent on")).toBeNull();
  });

  it("the Agent badge opens Settings > Agent > Activity", async () => {
    stub(true);
    renderShell(<Header />);
    fireEvent.click(await screen.findByText("Agent on"));
    expect(useUi.getState()).toMatchObject({ page: "settings", settingsTab: "agent", agentView: "activity" });
  });
});

describe("Settings tabs", () => {
  it("shows one section at a time", async () => {
    stub(false);
    act(() => useUi.setState({ page: "settings", settingsTab: "general", agentView: "settings" }));
    renderShell(<SettingsPage />);
    expect(await screen.findByRole("combobox", { name: "Language" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Providers" }));
    expect(screen.getByText("Ollama address")).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Language" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: "Agent" }));
    fireEvent.click(screen.getByRole("tab", { name: "Agent activity" }));
    expect(await screen.findByText("No actions yet.")).toBeInTheDocument();
  });
});
