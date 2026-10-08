import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/shell/Header";
import { Rail } from "@/components/shell/Rail";
import { useModeShortcuts, useRememberMode } from "@/components/shell/modeHooks";
import { OverviewPage } from "@/pages/OverviewPage";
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
beforeEach(() => act(() => useUi.setState({ page: "chat", mode: "chat", lastPage: { chat: "chat", studio: "overview" } })));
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
    // Chat holds chatting and what chats use; each icon has a visible label
    expect(within(nav).getByRole("button", { name: "Documents" })).toHaveAttribute("title", "Knowledge");
    expect(within(nav).queryByRole("button", { name: "Compare" })).toBeNull();
    expect(within(nav).queryByRole("button", { name: "Evaluate" })).toBeNull();
    fireEvent.click(within(nav).getByRole("button", { name: "Memory" }));

    const switcher = screen.getByRole("button", { name: "Chat" });
    fireEvent.click(switcher);
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Create & Train/ }));
    expect(useUi.getState()).toMatchObject({ mode: "studio", page: "overview" });
    expect(within(nav).getByRole("button", { name: "Compare" })).toBeInTheDocument();
    expect(within(nav).getByRole("button", { name: "Evaluate" })).toBeInTheDocument();
    expect(within(nav).queryByRole("button", { name: "Documents" })).toBeNull();

    // keyboard: open with ArrowDown, move, Enter picks; Esc closes and returns focus
    const studio = screen.getByRole("button", { name: "Create & Train" });
    fireEvent.keyDown(studio, { key: "ArrowDown" });
    const menu = screen.getByRole("menu");
    expect(screen.getByRole("menuitemradio", { name: /Create & Train/ })).toHaveFocus();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(screen.queryByRole("menu")).toBeNull();
    expect(studio).toHaveFocus();
    fireEvent.keyDown(studio, { key: "ArrowDown" });
    fireEvent.keyDown(screen.getByRole("menu"), { key: "ArrowUp" });
    expect(screen.getByRole("menuitemradio", { name: /^Chat/ })).toHaveFocus();
    fireEvent.click(screen.getByRole("menuitemradio", { name: /^Chat/ }));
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

describe("mode shortcuts and memory", () => {
  function Hooks() {
    useModeShortcuts();
    useRememberMode();
    return null;
  }

  it("Alt+1 and Alt+2 switch modes", () => {
    stub(false);
    renderShell(<Hooks />);
    fireEvent.keyDown(document, { code: "Digit2", altKey: true });
    expect(useUi.getState()).toMatchObject({ mode: "studio", page: "overview" });
    fireEvent.keyDown(document, { code: "Digit1", altKey: true });
    expect(useUi.getState().mode).toBe("chat");
    fireEvent.keyDown(document, { code: "Digit2", altKey: true, ctrlKey: true });
    expect(useUi.getState().mode).toBe("chat");
  });

  it("comes back to the saved mode and page, and saves changes", async () => {
    const patches: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/settings" && init?.method === "PATCH") {
          patches.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ values: {} }));
        }
        if (url === "/api/settings")
          return new Response(JSON.stringify({ values: { "ui.mode": "studio", "ui.page.chat": "models", "ui.page.studio": "evals" }, data_dir: "" }));
        return new Response("{}");
      }),
    );
    renderShell(<Hooks />);
    await vi.waitFor(() => expect(useUi.getState()).toMatchObject({ mode: "studio", page: "evals" }));
    act(() => useUi.getState().setMode("chat"));
    expect(useUi.getState().page).toBe("models");
    await vi.waitFor(() => expect(patches).toContainEqual({ "ui.mode": "chat" }));
  });
});

describe("Overview", () => {
  it("lists what exists, says training is not built, and shows this computer", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url === "/api/system"
          ? new Response(JSON.stringify({ cpu: { status: "unavailable", reason: "READ_FAILED" }, ram: { status: "ok", total_bytes: 16 * 1024 ** 3, used_bytes: 8 * 1024 ** 3 }, gpu: { status: "ok", name: "Test GPU", vram_total_bytes: 4 * 1024 ** 3, vram_used_bytes: 1024 ** 3, utilization_percent: null, temperature_c: null }, disks: [], voice: { status: "unavailable", reason: "NOT_LOADED" } }))
          : new Response("{}"),
      ),
    );
    renderShell(<OverviewPage />);
    expect(screen.getByText(/Training is not built yet/)).toBeInTheDocument();
    expect(await screen.findByText(/Test GPU/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open: Evaluate models" }));
    expect(useUi.getState()).toMatchObject({ mode: "studio", page: "evals" });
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
