import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Phase 11 item 85: Pyodide for "Run" under Python code in answers, downloaded once. */
export interface PythonStatus {
  installed: boolean;
  version: string;
  state: "idle" | "downloading" | "done" | "failed";
  done: number;
  total: number;
  bytes: number;
  error: { code: string; params: Record<string, unknown> } | null;
}

export function usePythonStatus() {
  return useQuery({
    queryKey: ["python-status"],
    queryFn: () => api<PythonStatus>("/api/sandbox/python/status"),
    refetchInterval: (q) => (q.state.data?.state === "downloading" ? 1000 : false),
  });
}

export function usePythonSetup() {
  const qc = useQueryClient();
  const set = (d: PythonStatus) => qc.setQueryData(["python-status"], d);
  return {
    download: useMutation({
      mutationFn: () => api<PythonStatus>("/api/sandbox/python/download", { method: "POST" }),
      onSuccess: set,
    }),
    remove: useMutation({
      mutationFn: () => api<PythonStatus>("/api/sandbox/python", { method: "DELETE" }),
      onSuccess: set,
    }),
  };
}
