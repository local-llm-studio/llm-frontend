import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export interface UpdateStatus {
  current: string;
  release: {
    version: string;
    current: string;
    newer: boolean;
    notes: string;
    page: string | null;
    installer: { url: string; size: number | null } | null;
    checksums: string | null;
  } | null;
  download: {
    version: string;
    state: "running" | "verified" | "error" | "cancelled";
    done_bytes: number;
    total_bytes: number | null;
    path: string | null;
    error_code: string | null;
  } | null;
}

export function useUpdates() {
  return useQuery({
    queryKey: ["updates"],
    queryFn: () => api<UpdateStatus>("/api/updates"),
    refetchInterval: (q) => (q.state.data?.download?.state === "running" ? 1000 : false),
  });
}

export function useUpdateAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: "check" | "download") => api<UpdateStatus>(`/api/updates/${action}`, { method: "POST" }),
    onSuccess: (d) => qc.setQueryData(["updates"], d),
  });
}
