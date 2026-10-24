import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** The built-in engine for My AI (llama.cpp's llama-server, Settings › My AI). */
export interface LlamaStatus {
  installed: boolean;
  version: string;
  bytes: number;
  running: boolean;
  model: string | null;
  download: {
    state: "idle" | "downloading" | "done" | "failed";
    bytes: number;
    total: number;
    error: { code: string; params: Record<string, unknown> } | null;
  };
}

export function useLlamaStatus(enabled = true) {
  return useQuery({
    queryKey: ["llama-status"],
    enabled,
    queryFn: () => api<LlamaStatus>("/api/llama/status"),
    refetchInterval: (q) => (q.state.data?.download.state === "downloading" ? 1500 : 10_000),
  });
}

export function useLlamaSetup() {
  const qc = useQueryClient();
  const set = (d: LlamaStatus) => qc.setQueryData(["llama-status"], d);
  return {
    download: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama/download", { method: "POST" }), onSuccess: set }),
    stop: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama/stop", { method: "POST" }), onSuccess: set }),
    remove: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama", { method: "DELETE" }), onSuccess: set }),
  };
}
