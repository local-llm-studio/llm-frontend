import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";
import type { ChatFolder } from "@/api/folders";
import { ProjectTasks } from "@/components/projects/ProjectTasks";
import { useStream } from "@/stores/stream";

const settings = (enabled: boolean) => ({
  elevated: false, protected: [], approval_seconds: 120, tools: [], tool_spec_chars: 0, extra: { installed: true, install_command: "" },
  settings: { enabled, roots: ["E:\\Work"], apps: [], policy: { T0: "ask", T1: "ask", T2: "ask" }, max_steps: 8,
    run_command: false, web_fetch: false, max_task_steps: 100, max_task_minutes: 60, ready_percent: 80 },
});

const task = (o: object = {}) => ({
  id: "t1", chat_id: "c1", goal: "Sort the PDFs", folder: "E:\\Work", provider: "lmstudio", model: "qwen3-8b",
  status: "running", steps: 3, max_steps: 100, max_minutes: 60, allow_edits: false, report: "", error: null,
  created_at: "2026-10-16T10:00:00Z", started_at: "2026-10-16T10:00:00Z", finished_at: null,
  plan: [{ text: "list the files", status: "done" }, { text: "make year folders", status: "doing" }, { text: "write index.md", status: "todo" }],
  pending: [],
  ...o,
});

function stub(opts: { enabled?: boolean; tasks?: object[]; ready?: boolean } = {}) {
  const calls: { url: string; method: string; body: unknown }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/agent") return json(settings(opts.enabled ?? true));
      if (url === "/api/folders/p1/tasks" && method === "POST") return json(task({ id: "t2" }));
      if (url === "/api/folders/p1/tasks") return json(opts.tasks ?? [task()]);
      if (url.startsWith("/api/agent/tasks/")) return json((opts.tasks ?? [task()])[0]);
      if (url.startsWith("/api/agent/calls")) return json({ items: [], total: 0 });
      if (url === "/api/agent/bench")
        return json({ runs: opts.ready ? [{ id: "b", provider: "lmstudio", model: "qwen3-8b", status: "finished", passed: 18, total: 20,
          results: [], error: null, started_at: "", finished_at: "" }] : [], progress: null, ready_ratio: 0.8, tasks: [] });
      if (url === "/api/providers/lmstudio/models") return json([{ name: "qwen3-8b", size_bytes: 1, context_length: 1 }]);
      return json({});
    }),
  );
  return calls;
}

const project = (o: Partial<ChatFolder> = {}): ChatFolder => ({
  id: "p1", name: "Farm", created_at: "2026-10-16T10:00:00Z", root_path: "E:\\Work", ...o,
});

function renderPage(folder: ChatFolder = project()) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ProjectTasks folder={folder} />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
beforeEach(() => act(() => useStream.setState({ pending: [] })));
afterEach(() => vi.unstubAllGlobals());

describe("a project's Tasks tab", () => {
  it("says to link a folder when the project has none", async () => {
    stub({ tasks: [] });
    renderPage(project({ root_path: null }));
    expect(await screen.findByText(/Link a folder on this PC in the Settings tab first/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start the task" })).toBeNull();
  });

  it("says to switch Agent mode on when it is off", async () => {
    stub({ enabled: false });
    renderPage();
    expect(await screen.findByText(/Agent mode is off/)).toBeInTheDocument();
  });

  it("starts a task only on a ready model, unless Try anyway is ticked", async () => {
    const calls = stub({ tasks: [] });
    renderPage();
    fireEvent.change(await screen.findByRole("textbox", { name: "What should it do?" }), { target: { value: "Tidy up" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Subfolder (optional)" }), { target: { value: "docs" } });
    fireEvent.change(await screen.findByRole("combobox", { name: "Model" }), { target: { value: "qwen3-8b" } });
    expect(await screen.findByText(/has not taken the readiness test/)).toBeInTheDocument();
    const start = screen.getByRole("button", { name: "Start the task" });
    expect(start).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Try anyway/ }));
    fireEvent.click(start);
    await waitFor(() =>
      expect(calls.find((c) => c.url === "/api/folders/p1/tasks" && c.method === "POST")?.body).toEqual({
        goal: "Tidy up", subfolder: "docs", provider: "lmstudio", model: "qwen3-8b", allow_edits: false, force: true,
      }),
    );
  });

  it("a ready model starts without Try anyway", async () => {
    stub({ tasks: [], ready: true });
    renderPage();
    fireEvent.change(await screen.findByRole("textbox", { name: "What should it do?" }), { target: { value: "Tidy up" } });
    fireEvent.change(await screen.findByRole("combobox", { name: "Model" }), { target: { value: "qwen3-8b" } });
    expect(await screen.findByText("Ready: passed 18 of 20 readiness tasks.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Start the task" })).toBeEnabled();
  });

  it("shows the plan, and a task's pending approval reaches the approval dialog once", async () => {
    const pending = { id: "call1", tool: "create_file", tier: "T2", args: {}, args_hash: "h", preview: {}, status: "pending",
      chat_id: "c1", message_id: "m", decision: null, decided_at: null, expires_at: null, result_summary: null, error: null,
      duration_ms: null, tainted: false, source: "text", created_at: "", can_remember: false };
    stub({ tasks: [task({ pending: [pending] })] });
    renderPage();
    expect(await screen.findByText("make year folders")).toBeInTheDocument();
    expect(screen.getByText("(1/3 done)")).toBeInTheDocument();
    await waitFor(() => expect(useStream.getState().pending.map((p) => p.id)).toEqual(["call1"]));
    expect(screen.getByRole("button", { name: "Stop" })).toBeInTheDocument();
  });
});
