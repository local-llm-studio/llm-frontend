import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Header } from "@/components/shell/Header";
import { Rail } from "@/components/shell/Rail";
import { useChatPanel } from "@/api/settings";
import { useHistoryNav, useModeShortcuts, useRememberMode } from "@/components/shell/modeHooks";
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
  const SYSTEM = { cpu: { status: "unavailable", reason: "READ_FAILED" }, ram: { status: "ok", total_bytes: 16 * 1024 ** 3, used_bytes: 8 * 1024 ** 3 }, gpu: { status: "ok", name: "Test GPU", vram_total_bytes: 4 * 1024 ** 3, vram_used_bytes: 1024 ** 3, utilization_percent: null, temperature_c: null }, disks: [], voice: { status: "unavailable", reason: "NOT_LOADED" } };

  function stubOverview(setup: object) {
    const calls: { url: string; method: string; body: unknown }[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null });
        const json = (d: unknown) => new Response(JSON.stringify(d));
        if (url === "/api/system") return json(SYSTEM);
        if (url === "/api/training/setup") return json(setup);
        if (url === "/api/training/doctor")
          return json({ ready: false, issues: [], torch_gpu: null, disk_free_bytes: null,
            nvidia_smi: { name: "GeForce GTX 1650 Ti", vram_total_bytes: 4 * 2 ** 30, driver: "610", capability: [7, 5] } });
        if (url.startsWith("/api/training/setup/")) return json({ task: "train_env", status: "running", exit_code: null, output: [] });
        return json({});
      }),
    );
    return calls;
  }

  it("lists what exists, links to it, and shows this computer", async () => {
    stubOverview({ python: "x", python_found: true, llama_cpp: true, visual_cpp: true, git: true, base_python: "py -3.11", tools_folder: "E:/d", task: null });
    renderShell(<OverviewPage />);
    expect(screen.getByText(/get it ready below/)).toBeInTheDocument();
    expect(await screen.findByText(/Test GPU/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open: Evaluate models" }));
    expect(useUi.getState()).toMatchObject({ mode: "studio", page: "evals" });
  });

  it("explains step by step how to install Visual Studio C++ (with a picture), Python and git", async () => {
    stubOverview({ python: "x", python_found: false, llama_cpp: false, visual_cpp: false, git: false, base_python: null, tools_folder: "E:/d", task: null });
    renderShell(<OverviewPage />);
    // Visual Studio C++, Python, git (git's shows once the setup check says it is missing)
    await waitFor(() => expect(screen.getAllByText("How? Step by step")).toHaveLength(3));
    fireEvent.click(screen.getAllByText("How? Step by step")[0]);
    expect(screen.getByText(/as in the picture below/)).toBeInTheDocument();
    expect(screen.getByAltText(/Desktop development with C\+\+" ticked/)).toHaveAttribute("src", "/help/vs-desktop-cpp.png");
  });

  it("guides a first-time user: check the GPU, then install only after confirming", async () => {
    const calls = stubOverview({ python: "D:/x/.venv-train/Scripts/python.exe", python_found: false, llama_cpp: false, visual_cpp: false, git: true, base_python: "py -3.11", tools_folder: "E:/LLM/LocalLLMStudio",
      task: { task: "llama_cpp", status: "failed", exit_code: 2, output: ["Cloning ...", "ERROR: boom"] } });
    renderShell(<OverviewPage />);
    expect((await screen.findAllByText(/Desktop development with C\+\+/)).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Check this PC" }));
    expect(await screen.findByText(/GeForce GTX 1650 Ti, 4 GB VRAM, compute 7.5/)).toBeInTheDocument();
    expect(screen.getByText(/Less than 6 GB VRAM/)).toBeInTheDocument();
    // the last task's output is shown read-only, like a terminal
    expect(screen.getByLabelText("Output")).toHaveTextContent("ERROR: boom");
    fireEvent.click(screen.getByRole("button", { name: "Install" }));
    expect(calls.some((c) => c.url.startsWith("/api/training/setup/train_env"))).toBe(false); // asks first
    // the question is real text (not a missing key) and names the shared data folder
    expect(screen.getByRole("alertdialog")).toHaveTextContent(/download\.pytorch\.org .*E:\/LLM\/LocalLLMStudio/)
    fireEvent.click(screen.getByRole("button", { name: "Yes, download" }));
    await vi.waitFor(() =>
      expect(calls.find((c) => c.url === "/api/training/setup/train_env")?.body).toEqual({ cuda: "cu126" }),
    );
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

describe("browser Back and Forward", () => {
  function Nav() {
    useHistoryNav();
    return null;
  }
  // what the browser does on Back / Forward: restore an entry's state and fire popstate
  const pop = (state: unknown) => act(() => {
    window.dispatchEvent(new PopStateEvent("popstate", { state }));
  });

  it("each page change is an entry, and Back returns to the page before", () => {
    const view = render(<Nav />);
    const start = window.history.length;
    act(() => useUi.getState().setPage("myai"));
    const myai = window.history.state;
    act(() => useUi.getState().openSettings("voice"));
    const settings = window.history.state;
    expect(window.history.length).toBe(start + 2);
    expect(myai.llmStudioNav).toMatchObject({ page: "myai" });
    expect(settings.llmStudioNav).toMatchObject({ page: "settings", settingsTab: "voice" });

    pop(myai);
    expect(useUi.getState()).toMatchObject({ page: "myai", mode: "studio" });
    expect(window.history.length).toBe(start + 2); // going back adds no entry
    pop(settings);
    expect(useUi.getState()).toMatchObject({ page: "settings", settingsTab: "voice" });
    view.unmount();
  });

  it("ignores history entries that are not the app's", () => {
    const view = render(<Nav />);
    act(() => useUi.getState().setPage("data"));
    pop({ llmStudioNav: { page: "../evil" } });
    pop(null);
    expect(useUi.getState().page).toBe("data");
    view.unmount();
  });
});

describe("chat settings panel switch", () => {
  beforeEach(() => act(() => useUi.setState({ chatPanel: null })));
  function Switch() {
    const [open, setOpen] = useChatPanel();
    return (
      <button type="button" onClick={() => setOpen(!open)}>
        {open ? "open" : "closed"}
      </button>
    );
  }

  it("still switches when saving fails (a backend that does not know the setting)", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) =>
        init?.method === "PATCH"
          ? new Response(JSON.stringify({ error: { code: "UNKNOWN_SETTING", params: { key: "ui.chat_panel" } } }), { status: 400 })
          : new Response(JSON.stringify({ values: {}, data_dir: "C:/d" })),
      ),
    );
    renderShell(<Switch />);
    fireEvent.click(await screen.findByText("closed")); // hidden by default (the model chip opens it)
    await new Promise((r) => setTimeout(r, 20)); // the refused save has come back
    expect(screen.getByText("open")).toBeInTheDocument();
  });

  it("hides and shows the panel at once and saves the choice", async () => {
    const patches: unknown[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/settings" && init?.method === "PATCH") {
          patches.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify({ values: { "ui.chat_panel": false } }));
        }
        return new Response(JSON.stringify({ values: { "ui.chat_panel": true }, data_dir: "C:/d" }));
      }),
    );
    renderShell(<Switch />);
    fireEvent.click(await screen.findByText("open"));
    expect(await screen.findByText("closed")).toBeInTheDocument();
    expect(patches).toEqual([{ "ui.chat_panel": false }]);
  });
});
