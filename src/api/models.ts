import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { ProviderName } from "./types";

/** A model download run by the provider (GET /api/pulls). */
export interface PullJob {
  id: string;
  provider: ProviderName;
  model: string;
  can_cancel: boolean;
  status: "running" | "done" | "error" | "cancelled";
  completed: number | null;
  total: number | null;
  error: { code: string; params: Record<string, unknown> } | null;
  started_at: string;
}

/** Polled every second while a download runs, otherwise only when the page opens. */
export function usePulls() {
  return useQuery({
    queryKey: ["pulls"],
    queryFn: () => api<PullJob[]>("/api/pulls"),
    refetchInterval: (q) => (q.state.data?.some((j) => j.status === "running") ? 1000 : false),
  });
}

function useRefreshModels() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["models"] });
    void qc.invalidateQueries({ queryKey: ["loaded"] });
  };
}

export function useStartPull() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ provider, model }: { provider: ProviderName; model: string }) =>
      api<PullJob>(`/api/providers/${provider}/pull`, { method: "POST", body: JSON.stringify({ model }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pulls"] }),
  });
}

export function useRemovePull() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<PullJob>(`/api/pulls/${id}`, { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pulls"] }),
  });
}

export function useDeleteModel() {
  const refresh = useRefreshModels();
  return useMutation({
    mutationFn: ({ provider, model }: { provider: ProviderName; model: string }) =>
      api(`/api/providers/${provider}/models/delete`, { method: "POST", body: JSON.stringify({ model }) }),
    onSuccess: refresh,
  });
}

export function useUnloadModel() {
  const refresh = useRefreshModels();
  return useMutation({
    mutationFn: ({ provider, model }: { provider: ProviderName; model: string }) =>
      api(`/api/providers/${provider}/unload`, { method: "POST", body: JSON.stringify({ model }) }),
    onSuccess: refresh,
  });
}
