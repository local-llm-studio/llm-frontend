import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export interface TranslateStatus {
  installed: boolean;
  missing_module: string | null;
  install_command: string;
  downloaded: boolean;
  loaded: boolean;
  device: string | null;
  model: string;
  license: string;
  size_bytes: number;
  download: { state: "missing" | "running" | "done" | "error"; total_bytes: number | null; done_bytes: number; error_code: string | null };
}

/** Polled while the model downloads. */
export function useTranslateStatus(enabled = true) {
  return useQuery({
    queryKey: ["translate"],
    queryFn: () => api<TranslateStatus>("/api/translate"),
    enabled,
    refetchInterval: (q) => (q.state.data?.download.state === "running" ? 1000 : false),
  });
}

export function useDownloadTranslator() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<TranslateStatus>("/api/translate/download", { method: "POST" }),
    onSuccess: (d) => qc.setQueryData(["translate"], d),
  });
}
