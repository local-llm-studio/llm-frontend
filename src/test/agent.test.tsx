import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AgentStatus, PendingCall, ToolCallRecord } from "@/api/agent";
import { errorText } from "@/api/client";
import { postStream } from "@/api/stream";
import type { Message } from "@/api/types";
import { ApprovalDialog } from "@/components/agent/ApprovalDialog";
import { MessageItem } from "@/components/chat/MessageItem";
import { AgentCard } from "@/components/settings/AgentCard";
import i18n from "@/i18n";
import { ActivityPage } from "@/pages/ActivityPage";
import { useStream } from "@/stores/stream";

const record = (o: Partial<ToolCallRecord> = {}): ToolCallRecord => ({
  id: "tc1",
  chat_id: "c1",
  message_id: "a1",
  tool: "delete",
  tier: "T3",
  args: { path: "notes.txt" },
  args_hash: "f".repeat(64),
  preview: { path: "E:\\AgentTest\\notes.txt", items: 1 },
  status: "pending",
  decision: null,
  decided_at: null,
  expires_at: new Date(Date.now() + 120_000).toISOString(),
  result_summary: null,
  error: null,
  duration_ms: null,
  tainted: false,
  source: "text",
  created_at: "2026-10-08T03:00:00Z",
  ...o,
});

type Call = { url: string; method: string; body: unknown };

function stubFetch(routes: Record<string, unknown> = {}) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : null });
      const key = Object.keys(routes).find((k) => url.startsWith(k));
      const body = key ? routes[key] : {};
      if (body instanceof Response) return body;
      return new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
    }),
  );
  return calls;
}

function withQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  useStream.setState({ pending: [] });
});

describe("tool events in the stream", () => {
  it("passes tool_pending, tool_running and tool_result on", async () => {
    const pending = record();
    const chunks = [
      'event: start\ndata: {"user_message":{"id":"u"},"assistant_message":{"id":"a"},"agent":{"available":true,"reason":null,"enabled":true}}\n\n',
      `event: tool_pending\ndata: ${JSON.stringify({ ...pending, can_remember: false })}\n\n`,
      `event: tool_running\ndata: ${JSON.stringify({ ...pending, status: "running" })}\n\n`,
      `event: tool_result\ndata: ${JSON.stringify({ ...pending, status: "done" })}\n\n`,
      'event: done\ndata: {"message":{"id":"a","status":"complete"}}\n\n',
    ];
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const c of chunks) controller.enqueue(new TextEncoder().encode(c));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, { status: 200 })),
    );
    const h = { onStart: vi.fn(), onDelta: vi.fn(), onDone: vi.fn(), onError: vi.fn(), onToolPending: vi.fn(), onToolUpdate: vi.fn() };
    await postStream("/x", {}, h);
    expect(h.onStart.mock.calls[0][0].agent.available).toBe(true);
    expect(h.onToolPending).toHaveBeenCalledWith({ ...pending, can_remember: false });
    expect(h.onToolUpdate.mock.calls.map((c) => c[0].status)).toEqual(["running", "done"]);
  });
});

describe("confirmation dialog", () => {
  const show = (o: Partial<PendingCall> = {}) => {
    act(() => useStream.setState({ pending: [{ ...record(), can_remember: false, ...o }] }));
    return render(<ApprovalDialog />);
  };

  it("shows what will run, focuses Deny, and Enter never approves", async () => {
    const calls = stubFetch();
    show({ tainted: true, source: "voice" });
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Allow: Delete to the Recycle Bin?")).toBeInTheDocument();
    expect(within(dialog).getByText("E:\\AgentTest\\notes.txt")).toBeInTheDocument();
    expect(within(dialog).getByText(/T3 · Delete, commands, internet/)).toBeInTheDocument();
    expect(within(dialog).getByText(/could be trying to trick the model/)).toBeInTheDocument();
    expect(within(dialog).getByText(/came from speech/)).toBeInTheDocument();
    expect(within(dialog).queryByRole("checkbox")).toBeNull(); // T3: nothing to remember
    const deny = within(dialog).getByRole("button", { name: "Deny" });
    await waitFor(() => expect(deny).toHaveFocus());
    const allow = within(dialog).getByRole("button", { name: "Allow" });
    // keyDown returns false when the default action (activating the button) was prevented.
    expect(fireEvent.keyDown(allow, { key: "Enter" })).toBe(false);
    fireEvent.keyDown(dialog, { key: "Enter" });
    expect(calls).toEqual([]);
  });

  it("approves with the exact argument hash and the remember choice", async () => {
    const calls = stubFetch({ "/api/agent/calls/": { approved: "tc1" } });
    show({ tier: "T1", tool: "open_url", can_remember: true, preview: { url: "https://example.org/" } });
    fireEvent.click(await screen.findByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toEqual({
      url: "/api/agent/calls/tc1/approve",
      method: "POST",
      body: { args_hash: "f".repeat(64), remember: true },
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Escape denies", async () => {
    const calls = stubFetch({ "/api/agent/calls/": { denied: "tc1" } });
    show();
    fireEvent.keyDown(await screen.findByRole("dialog"), { key: "Escape" });
    await waitFor(() => expect(calls.map((c) => c.url)).toEqual(["/api/agent/calls/tc1/deny"]));
  });

  it("closes when the server says the call is no longer waiting", async () => {
    stubFetch({
      "/api/agent/calls/": new Response(JSON.stringify({ error: { code: "APPROVAL_NOT_FOUND", params: {} } }), { status: 404 }),
    });
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Allow" }));
    await waitFor(() => expect(useStream.getState().pending).toEqual([]));
  });
});

describe("tool calls under an answer", () => {
  it("shows each call collapsed with its tier and status", () => {
    const m: Message = {
      id: "a1",
      chat_id: "c1",
      parent_id: "u1",
      role: "assistant",
      content: "Done.",
      status: "complete",
      model: "m",
      provider: "lmstudio",
      duration_ms: null,
      tokens_per_sec: null,
      prompt_tokens: null,
      completion_tokens: null,
      rating: null,
      corrections_used: null,
      error_code: null,
      created_at: "2026-10-08T03:00:00Z",
      tool_calls: [
        record({ tool: "list_dir", tier: "T0", status: "done", decision: "policy", result_summary: "a.txt\nb.txt" }),
        record({ id: "tc2", status: "denied", decision: "user" }),
        record({ id: "tc3", tool: "read_text_file", tier: "T0", status: "failed", error: { code: "PATH_NOT_ALLOWED", params: { path: "C:\\Windows\\win.ini", reason: "outside_roots" } } }),
      ],
    };
    const noop = vi.fn();
    render(
      <MessageItem
        message={m}
        busy={false}
        onStop={noop}
        onRegenerate={noop}
        onEdit={noop}
        onSwitchVersion={noop}
        onChooseModel={noop}
      />,
    );
    const group = screen.getByLabelText("Actions the model asked for");
    expect(within(group).getByText("List a folder")).toBeInTheDocument();
    expect(within(group).getByText("Done")).toBeInTheDocument();
    expect(within(group).getByText("Denied")).toBeInTheDocument();
    expect(
      within(group).getByText("This location is not allowed: C:\\Windows\\win.ini. It is outside your allowed folders."),
    ).toBeInTheDocument();
    expect(within(group).getAllByRole("group").every((d) => !(d as HTMLDetailsElement).open)).toBe(true);
  });
});

const status = (o: Partial<AgentStatus> = {}): AgentStatus => ({
  elevated: false,
  settings: {
    enabled: false,
    roots: [],
    apps: [],
    policy: { T0: "ask", T1: "ask", T2: "ask" },
    max_steps: 8,
    max_task_steps: 100,
    max_task_minutes: 60,
    ready_percent: 80,
    run_command: false,
    web_fetch: false,
    spotify_client_id: "",
    spotify_client_secret: "",
    spotify_secret_set: false,
    protected_extra: [],
    protected_off: [],
  },
  protected: ["C:\\Windows"],
  approval_seconds: 120,
  tools: [{ name: "list_dir", tier: "T0", enabled: true }],
  extra: { installed: true, install_command: "pip install send2trash" },
  ...o,
});

describe("Settings → Agent mode", () => {
  it("adds a folder through the backend and shows its refusal", async () => {
    const refusal = { error: { code: "PATH_NOT_ALLOWED", params: { path: "C:\\", reason: "drive_root" } } };
    let put = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          put += 1;
          return new Response(JSON.stringify(refusal), { status: 403 });
        }
        return new Response(JSON.stringify(url === "/api/agent" ? status() : {}));
      }),
    );
    withQuery(<AgentCard />);
    expect(await screen.findByText("None yet: file tools are refused.")).toBeInTheDocument();
    fireEvent.change(screen.getAllByPlaceholderText(/Folder path/)[0], { target: { value: "C:\\" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Add" })[0]);
    expect(await screen.findByRole("alert")).toHaveTextContent("A whole drive cannot be allowed");
    expect(put).toBe(1);
    expect(screen.getByText(/Always asks, every single time/)).toBeInTheDocument();
  });

  it("saves the Spotify keys, sends the secret only when typed, and explains a refused search", async () => {
    const puts: unknown[] = [];
    const saved = status();
    saved.settings = { ...saved.settings, spotify_client_id: "a".repeat(32), spotify_secret_set: true };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PUT") {
          puts.push(JSON.parse(String(init.body)));
          return new Response(JSON.stringify(saved));
        }
        return new Response(JSON.stringify(url === "/api/agent" ? (puts.length ? saved : status()) : {}));
      }),
    );
    withQuery(<AgentCard />);
    fireEvent.change(await screen.findByRole("textbox", { name: "Client ID" }), { target: { value: "a".repeat(32) } });
    fireEvent.change(screen.getByLabelText("Client Secret"), { target: { value: "b".repeat(32) } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(puts[0]).toEqual({ spotify_client_id: "a".repeat(32), spotify_client_secret: "b".repeat(32) }));
    expect(await screen.findByPlaceholderText("Secret saved (type to replace)")).toHaveValue("");
    // a new Client ID alone does not clear the saved secret
    fireEvent.change(screen.getByRole("textbox", { name: "Client ID" }), { target: { value: "c".repeat(32) } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(puts[1]).toEqual({ spotify_client_id: "c".repeat(32) }));
    expect(errorText(i18n.t, "SPOTIFY_FAILED", { reason: "spotify_http", http: 429 })).toBe(
      "Spotify did not answer the search. Spotify answered with error 429.",
    );
  });

  it("protected folders: locked ones stay, built-in ones turn off, own ones are added and removed", async () => {
    const puts: unknown[] = [];
    const s = status({
      protected: ["C:\\Windows", "C:\\Users\\me\\AppData", "E:\\Work\\Private"],
      protected_items: [
        { path: "C:\\Windows", kind: "locked", on: true },
        { path: "C:\\Users\\me\\AppData", kind: "builtin", on: true },
        { path: "E:\\Work\\Private", kind: "user", on: true },
      ],
    });
    s.settings = { ...s.settings, protected_extra: ["E:\\Work\\Private"] };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (init?.method === "PUT") puts.push(JSON.parse(String(init.body)));
        return new Response(JSON.stringify(url.startsWith("/api/agent") ? s : {}));
      }),
    );
    withQuery(<AgentCard />);
    expect(await screen.findByText("Always")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox", { name: "Protect C:\\Windows" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Protect C:\\Users\\me\\AppData" }));
    await waitFor(() => expect(puts[0]).toEqual({ protected_off: ["C:\\Users\\me\\AppData"] }));
    const row = screen.getByText("E:\\Work\\Private").closest("li") as HTMLElement;
    fireEvent.click(within(row).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(puts[1]).toEqual({ protected_extra: [] }));
    fireEvent.change(screen.getByRole("textbox", { name: "Folder to protect" }), { target: { value: "D:\\Taxes" } });
    fireEvent.submit(screen.getByRole("textbox", { name: "Folder to protect" }).closest("form") as HTMLFormElement);
    await waitFor(() => expect(puts[2]).toEqual({ protected_extra: ["E:\\Work\\Private", "D:\\Taxes"] }));
  });

  it("explains why Agent mode cannot be turned on as Administrator", async () => {
    stubFetch({ "/api/agent": status({ elevated: true }) });
    withQuery(<AgentCard />);
    expect(await screen.findByText(/running as Administrator/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Turning this off/ })).toBeDisabled();
  });
});

describe("Activity page", () => {
  beforeEach(() => {
    stubFetch({
      "/api/agent/calls?": { items: [{ ...record({ status: "done", decision: "user" }), chat_title: "Clean up" }], total: 1 },
      "/api/agent/calls": { deleted: 1 },
      "/api/agent": status(),
    });
  });

  it("lists calls, filters and clears after confirming", async () => {
    withQuery(<ActivityPage />);
    expect(await screen.findByText("Clean up")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear log" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(
        (fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls.some(
          (c) => c[0] === "/api/agent/calls" && c[1]?.method === "DELETE",
        ),
      ).toBe(true),
    );
    fireEvent.change(screen.getByRole("combobox", { name: "Status" }), { target: { value: "failed" } });
    await waitFor(() =>
      expect(
        (fetch as unknown as { mock: { calls: string[][] } }).mock.calls.some((c) => c[0].includes("status=failed")),
      ).toBe(true),
    );
  });
});

describe("undo a file change", () => {
  it("offers Undo only for a change that can be undone, and calls the API", async () => {
    const { ToolCallCard } = await import("@/components/agent/ToolCallCard");
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        calls.push(`${init?.method ?? "GET"} ${url}`);
        return new Response(JSON.stringify({ undone: true }));
      }),
    );
    const qc = new QueryClient();
    const view = render(
      <QueryClientProvider client={qc}>
        <ToolCallCard call={record({ id: "w1", tool: "write_file", tier: "T2", status: "done", undo: "available" })} />
        <ToolCallCard call={record({ id: "w2", tool: "write_file", tier: "T2", status: "done", undo: "undone" })} />
        <ToolCallCard call={record({ id: "w3", tool: "write_file", tier: "T2", status: "done", undo: "unavailable" })} />
      </QueryClientProvider>,
    );
    const buttons = view.getAllByRole("button", { name: "Undo this change" });
    expect(buttons).toHaveLength(1);
    expect(view.getByText("Undone")).toBeInTheDocument();
    expect(view.getByText(/can no longer be undone/)).toBeInTheDocument();
    fireEvent.click(buttons[0]);
    await waitFor(() => expect(calls).toContain("POST /api/agent/calls/w1/undo"));
  });
});
