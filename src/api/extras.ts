import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type ExtraName = "voice" | "rag" | "translate" | "agent" | "ocr" | "remote" | "browser";

export interface ExtrasStatus {
  extras: Record<ExtraName, { installed: boolean; packages: string[]; approx_mb: number }>;
  job: { name: ExtraName; state: "running" | "done" | "error" | "cancelled"; log: string[]; returncode: number | null } | null;
}

export function useExtras(enabled = true) {
  return useQuery({
    queryKey: ["extras"],
    queryFn: () => api<ExtrasStatus>("/api/extras"),
    enabled,
    refetchInterval: (q) => (q.state.data?.job?.state === "running" ? 1000 : false),
  });
}

export function useInstallExtra() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: ExtraName) => api<ExtrasStatus>(`/api/extras/${name}/install`, { method: "POST" }),
    onSuccess: (d) => qc.setQueryData(["extras"], d),
  });
}
