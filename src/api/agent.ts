// Agent mode (Phase 6). The backend decides and runs everything; this file only shows the
// state and sends the user's own decisions (approve with the exact argument hash, or deny).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { FilePayload } from "./io";

export type Tier = "T0" | "T1" | "T2" | "T3";
export type ToolCallStatus = "pending" | "approved" | "denied" | "expired" | "running" | "done" | "failed" | "cancelled";

/** One row of the audit log; also what the chat shows under an answer. */
export interface ToolCallRecord {
  id: string;
  chat_id: string;
  message_id: string | null;
  tool: string;
  tier: Tier;
  args: Record<string, unknown>;
  args_hash: string | null;
  /** What the backend will actually do: resolved paths, final URL, exact command, diff. */
  preview: Record<string, unknown> | null;
  status: ToolCallStatus;
  decision: "user" | "policy" | null;
  decided_at: string | null;
  expires_at: string | null;
  result_summary: string | null;
  error: { code: string; params: Record<string, unknown> } | null;
  duration_ms: number | null;
  /** Untrusted content was already in the turn, so this call had to ask. */
  tainted: boolean;
  source: "text" | "voice";
  created_at: string;
  /** Activity page only. */
  chat_title?: string;
  /** A finished file change (T2): can it be undone ("unavailable": its old content was pruned)? */
  undo?: "available" | "undone" | "unavailable" | null;
}

/** A call waiting for the user (SSE tool_pending). */
export interface PendingCall extends ToolCallRecord {
  /** The dialog may offer "allow for this chat". */
  can_remember: boolean;
}

export interface AgentApp {
  id: string;
  name: string;
  path: string;
}

export interface AgentSettings {
  enabled: boolean;
  roots: string[];
  apps: AgentApp[];
  policy: { T0: "ask" | "auto"; T1: "ask" | "chat"; T2: "ask" | "chat_folder" };
  max_steps: number;
  run_command: boolean;
  web_fetch: boolean;
  /** Phase 14 item 116 (T-22): the agent's own browser */
  browser?: boolean;
  /** Phase 10 tasks: tool calls and minutes per task; share of the readiness test to pass */
  max_task_steps: number;
  max_task_minutes: number;
  ready_percent: number;
  /** spotify_play: the user's own Spotify developer app (the secret is never sent back) */
  spotify_client_id: string;
  spotify_client_secret: string;
  spotify_secret_set?: boolean;
  /** Phase 12 Notion connector: the token is never sent back */
  notion_token?: string;
  notion_token_set?: boolean;
  /** Protected folders the user added, and built-in ones turned off (never the locked ones). */
  protected_extra: string[];
  protected_off: string[];
}

/** locked: never off (the app's data and code, Windows); builtin: can be turned off; user: added. */
export interface ProtectedItem {
  path: string;
  kind: "locked" | "builtin" | "user";
  on: boolean;
}

export interface AgentStatus {
  elevated: boolean;
  settings: AgentSettings;
  /** Folders no tool may touch, even inside an allowed folder. */
  protected: string[];
  protected_items?: ProtectedItem[];
  approval_seconds: number;
  tools: { name: string; tier: Tier; enabled: boolean }[];
  /** Characters of tool descriptions sent with every Agent message. */
  tool_spec_chars?: number;
  /** The `agent` extra (send2trash), needed for delete only. */
  extra: { installed: boolean; install_command: string };
  /** Phase 14 item 116: Playwright (the `browser` extra) and its Chromium */
  browser?: { playwright: boolean; chromium: boolean; state: "idle" | "installing" | "error"; error: string | null };
}

/** Whether this chat's next reply can use tools, and if not, why (an error code). */
export interface ChatAgentState {
  available: boolean;
  reason: string | null;
  enabled: boolean;
}

export function useAgent() {
  return useQuery({
    queryKey: ["agent"],
    queryFn: () => api<AgentStatus>("/api/agent"),
    // while the agent browser's Chromium downloads (Phase 14)
    refetchInterval: (q) => (q.state.data?.browser?.state === "installing" ? 2000 : false),
  });
}

/** Phase 14 item 116: download the agent browser's Chromium (Settings › Agent). */
export function useInstallBrowser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<AgentStatus>("/api/agent/browser/install", { method: "POST" }),
    onSuccess: (data) => qc.setQueryData(["agent"], data),
  });
}

export function useUpdateAgent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<AgentSettings>) =>
      api<AgentStatus>("/api/agent/settings", { method: "PUT", body: JSON.stringify(changes) }),
    onSuccess: (data) => {
      qc.setQueryData(["agent"], data);
      void qc.invalidateQueries({ queryKey: ["chat-agent"] });
    },
  });
}

export function useChatAgentState(chatId: string | null, model: string | null) {
  return useQuery({
    queryKey: ["chat-agent", chatId, model],
    queryFn: () => api<ChatAgentState>(`/api/chats/${chatId}/agent`),
    enabled: !!chatId,
    retry: false,
  });
}

export const approveCall = (id: string, argsHash: string, remember: boolean) =>
  api<{ approved: string }>(`/api/agent/calls/${id}/approve`, {
    method: "POST",
    body: JSON.stringify({ args_hash: argsHash, remember }),
  });

export const denyCall = (id: string) => api<{ denied: string }>(`/api/agent/calls/${id}/deny`, { method: "POST" });

export interface CallFilters {
  chat_id?: string;
  tool?: string;
  status?: ToolCallStatus | "";
  tier?: Tier | "";
  date_from?: string;
  date_to?: string;
}

function query(f: CallFilters, extra: Record<string, string> = {}) {
  const p = new URLSearchParams(extra);
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : "";
}

export function useAgentCalls(filters: CallFilters, limit = 100) {
  return useQuery({
    queryKey: ["agent-calls", filters, limit],
    queryFn: () =>
      api<{ items: ToolCallRecord[]; total: number }>(`/api/agent/calls${query(filters, { limit: String(limit) })}`),
    // Calls that are waiting or running change on their own.
    refetchInterval: (q) => (q.state.data?.items.some((c) => c.status === "pending" || c.status === "running") ? 2000 : false),
  });
}

export const exportCalls = (filters: CallFilters) => api<FilePayload>(`/api/agent/calls/export${query(filters)}`);

export interface BenchResult {
  id: string;
  passed: boolean;
  reason: string;
  steps: number;
  seconds: number;
  answer: string;
}

export interface BenchRun {
  id: string;
  provider: "ollama" | "lmstudio";
  model: string;
  status: "running" | "finished" | "cancelled" | "failed" | "interrupted";
  passed: number;
  total: number;
  results: BenchResult[];
  error: { code: string; params: Record<string, unknown> } | null;
  started_at: string;
  finished_at: string | null;
}

export interface BenchStatus {
  runs: BenchRun[];
  progress: { run_id: string; done: number; total: number; task: string } | null;
  ready_ratio: number;
  tasks: string[];
}

/** The readiness test's runs; polled while one runs. */
export function useBench() {
  return useQuery({
    queryKey: ["agent-bench"],
    queryFn: () => api<BenchStatus>("/api/agent/bench"),
    refetchInterval: (q) => (q.state.data?.progress ? 2000 : false),
  });
}

export function useStartBench() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { provider: "ollama" | "lmstudio"; model: string }) =>
      api<{ id: string }>("/api/agent/bench", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["agent-bench"] }),
  });
}

export function useCancelBench() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ cancelling: boolean }>("/api/agent/bench/cancel", { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["agent-bench"] }),
  });
}

export function useDeleteBench() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ deleted: string }>(`/api/agent/bench/${id}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["agent-bench"] }),
  });
}

/** Put back what a finished file change did (a user action; refused if the file changed since). */
export function useUndoCall() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ undone: boolean }>(`/api/agent/calls/${id}/undo`, { method: "POST" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["agent-calls"] });
      void qc.invalidateQueries({ queryKey: ["chat"] });
    },
  });
}

export function useClearCalls() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ deleted: number }>("/api/agent/calls", { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["agent-calls"] }),
  });
}
