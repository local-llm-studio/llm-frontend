import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { FilePayload } from "./io";
import type { ProviderName } from "./types";

export type CheckType = "contains" | "regex" | "exact";
export interface Check {
  type: CheckType;
  value: string;
  passed?: boolean;
}

export interface EvalItem {
  id?: string;
  prompt: string;
  reference: string;
  checks: Check[];
  language: string;
  tags: string[];
}

export interface EvalSetSummary {
  id: string;
  name: string;
  created_at: string;
  item_count: number;
  /** Phase 16 (T2): a locked set cannot be edited; a new version copies it */
  locked?: boolean;
  version?: number;
  parent_id?: string | null;
}

export interface EvalSet extends EvalSetSummary {
  items: EvalItem[];
}

export interface Target {
  provider: ProviderName;
  model: string;
}

export interface EvalRun {
  id: string;
  set_id: string;
  models: Target[];
  judge: Target | null;
  status: "running" | "done" | "cancelled" | "error" | "interrupted";
  error: { code: string; params: Record<string, unknown> } | null;
  started_at: string;
  finished_at: string | null;
  progress: { done: number; total: number; model: string | null } | null;
}

export type Rating = "good" | "ok" | "bad";

export interface EvalResult {
  id: string;
  item_id: string | null;
  model: string;
  provider: string;
  prompt: string;
  output: string;
  error_code: string | null;
  latency_ms: number | null;
  tokens_per_sec: number | null;
  auto_score: number | null;
  checks: Check[];
  manual_rating: Rating | null;
  judge_score: number | null;
  notes: string;
}

export interface SummaryRow {
  run_id: string;
  started_at: string;
  provider: string;
  model: string;
  answers: number;
  good: number;
  ok: number;
  bad: number;
  avg_auto: number | null;
  avg_judge: number | null;
  avg_latency_ms: number | null;
  avg_tokens_per_sec: number | null;
}

export function useEvalSets() {
  return useQuery({ queryKey: ["evals", "sets"], queryFn: () => api<EvalSetSummary[]>("/api/evals/sets") });
}

export function useEvalSet(id: string | null) {
  return useQuery({ queryKey: ["evals", "set", id], queryFn: () => api<EvalSet>(`/api/evals/sets/${id}`), enabled: !!id });
}

export function useEvalRuns(setId: string | null) {
  return useQuery({
    queryKey: ["evals", "runs", setId],
    queryFn: () => api<EvalRun[]>(`/api/evals/runs?set_id=${setId}`),
    enabled: !!setId,
    refetchInterval: (q) => (q.state.data?.some((r) => r.status === "running") ? 1500 : false),
  });
}

export function useEvalRun(runId: string | null) {
  return useQuery({
    queryKey: ["evals", "run", runId],
    queryFn: () => api<EvalRun & { results: EvalResult[] }>(`/api/evals/runs/${runId}`),
    enabled: !!runId,
    refetchInterval: (q) => (q.state.data?.status === "running" ? 1500 : false),
  });
}

export function useEvalSummary(setId: string | null) {
  return useQuery({
    queryKey: ["evals", "summary", setId],
    queryFn: () => api<SummaryRow[]>(`/api/evals/sets/${setId}/summary`),
    enabled: !!setId,
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ["evals"] });
}

export function useSaveEvalSet() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, name, items }: { id?: string; name: string; items: EvalItem[] }) =>
      api<EvalSet>(id ? `/api/evals/sets/${id}` : "/api/evals/sets", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify({ name, items }),
      }),
    onSuccess: refresh,
  });
}

/** Lock a set (one way), or copy it as a new version to edit. */
export function useLockEvalSet() {
  const refresh = useRefresh();
  return {
    lock: useMutation({ mutationFn: (id: string) => api<EvalSet>(`/api/evals/sets/${id}/lock`, { method: "POST" }), onSuccess: refresh }),
    newVersion: useMutation({
      mutationFn: (id: string) => api<EvalSet>(`/api/evals/sets/${id}/new-version`, { method: "POST" }),
      onSuccess: refresh,
    }),
  };
}

export function useDeleteEvalSet() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => api(`/api/evals/sets/${id}`, { method: "DELETE" }), onSuccess: refresh });
}

export function useStartRun() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: { set_id: string; targets: Target[]; judge: Target | null; pivot_lang?: "" | "en" | "th" }) =>
      api<EvalRun>("/api/evals/runs", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: refresh,
  });
}

export function useRunAction() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: "cancel" | "delete" }) =>
      action === "cancel"
        ? api(`/api/evals/runs/${id}/cancel`, { method: "POST" })
        : api(`/api/evals/runs/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useRateResult() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, manual_rating, notes }: { id: string; manual_rating: Rating | null; notes: string }) =>
      api<EvalResult>(`/api/evals/results/${id}`, { method: "PUT", body: JSON.stringify({ manual_rating, notes }) }),
    onSuccess: refresh,
  });
}

export const exportRun = (id: string) => api<FilePayload>(`/api/evals/runs/${id}/export`);

/** Phase 16 item 132: blind A/B rating of an evaluation run (model names hidden until finished). */
export interface BlindState {
  id: string;
  run_id: string;
  rater: string;
  total: number;
  done: number;
  finished: boolean;
  next: { key: string; prompt: string; a: string; b: string } | null;
  votes?: { model_a: string; model_b: string; choice: "a" | "b" | "tie" }[];
}

export interface BlindOverview {
  pairs: number;
  sessions: { id: string; rater: string; created_at: string; finished_at: string | null; votes: number }[];
  summary: {
    sessions: number;
    votes: number;
    few_votes: number;
    models: { model: string; wins: number; ties: number; losses: number; votes: number; win_rate: number | null }[];
    agreement: { pairs: number; percent: number } | null;
  };
}

export function useBlindOverview(runId: string | null) {
  return useQuery({
    queryKey: ["evals", "blind", runId],
    queryFn: () => api<BlindOverview>(`/api/evals/runs/${runId}/blind`),
    enabled: !!runId,
  });
}

export function useBlindSession(sid: string | null) {
  return useQuery({ queryKey: ["evals", "blind-session", sid], queryFn: () => api<BlindState>(`/api/evals/blind/${sid}`), enabled: !!sid });
}

export function useBlindActions() {
  const qc = useQueryClient();
  const set = (s: BlindState) => {
    qc.setQueryData(["evals", "blind-session", s.id], s);
    void qc.invalidateQueries({ queryKey: ["evals", "blind", s.run_id] });
  };
  return {
    start: useMutation({
      mutationFn: ({ runId, rater }: { runId: string; rater: string }) =>
        api<BlindState>(`/api/evals/runs/${runId}/blind`, { method: "POST", body: JSON.stringify({ rater }) }),
      onSuccess: set,
    }),
    vote: useMutation({
      mutationFn: ({ sid, key, choice }: { sid: string; key: string; choice: "a" | "b" | "tie" }) =>
        api<BlindState>(`/api/evals/blind/${sid}/vote`, { method: "POST", body: JSON.stringify({ key, choice }) }),
      onSuccess: set,
    }),
    finish: useMutation({
      mutationFn: (sid: string) => api<BlindState>(`/api/evals/blind/${sid}/finish`, { method: "POST" }),
      onSuccess: set,
    }),
    remove: useMutation({
      mutationFn: (sid: string) => api(`/api/evals/blind/${sid}`, { method: "DELETE" }),
      onSuccess: () => void qc.invalidateQueries({ queryKey: ["evals", "blind"] }),
    }),
  };
}

export const exportBlind = (runId: string) => api<FilePayload>(`/api/evals/runs/${runId}/blind/export`);
