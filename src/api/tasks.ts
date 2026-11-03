import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PendingCall } from "./agent";
import { api } from "./client";

/** A long task in a project's folder, run in the background (its Tasks tab, T-20c). */
export interface PlanItem {
  text: string;
  status: "todo" | "doing" | "done";
}

export interface AgentTaskInfo {
  id: string;
  chat_id: string;
  goal: string;
  folder: string;
  provider: "ollama" | "lmstudio";
  model: string;
  status: "running" | "paused" | "done" | "failed" | "stopped";
  plan: PlanItem[];
  steps: number;
  max_steps: number;
  max_minutes: number;
  allow_edits: boolean;
  /** the project it was started from (older tasks: none) */
  project_id: string | null;
  report: string;
  error: { code: string; params: Record<string, unknown> } | null;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
  /** approvals the running task waits for (shown in the approval dialog) */
  pending: PendingCall[];
}

export interface NewTask {
  goal: string;
  /** a folder inside the project's folder; "" = the project's folder */
  subfolder: string;
  provider: "ollama" | "lmstudio";
  model: string;
  allow_edits: boolean;
  force: boolean;
}

const running = (t?: AgentTaskInfo | AgentTaskInfo[] | null) =>
  Array.isArray(t) ? t.some((x) => x.status === "running") : t?.status === "running";

/** A project's tasks (and older ones whose folder is in the project's folder). */
export function useTasks(projectId: string) {
  return useQuery({
    queryKey: ["agent-tasks", projectId],
    queryFn: () => api<AgentTaskInfo[]>(`/api/folders/${projectId}/tasks`),
    refetchInterval: (q) => (running(q.state.data) ? 1500 : false),
  });
}

export function useTask(id: string | null) {
  return useQuery({
    queryKey: ["agent-task", id],
    queryFn: () => api<AgentTaskInfo>(`/api/agent/tasks/${id}`),
    enabled: !!id,
    refetchInterval: (q) => (running(q.state.data) ? 1500 : false),
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["agent-tasks"] });
    void qc.invalidateQueries({ queryKey: ["agent-task"] });
    void qc.invalidateQueries({ queryKey: ["agent-calls"] });
  };
}

export function useCreateTask(projectId: string) {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewTask) =>
      api<AgentTaskInfo>(`/api/folders/${projectId}/tasks`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: refresh,
  });
}

export function useTaskAction() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "resume" | "stop" | "undo-all" | "delete" }) =>
      action === "delete"
        ? api<{ deleted: string }>(`/api/agent/tasks/${id}`, { method: "DELETE" })
        : api<unknown>(`/api/agent/tasks/${id}/${action}`, { method: "POST" }),
    onSuccess: refresh,
  });
}
