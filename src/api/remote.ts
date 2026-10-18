import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Phone over home Wi-Fi (Phase 14 item 115, threat model T-21). */
export interface RemoteStatus {
  enabled: boolean;
  running: boolean;
  url: string | null;
  port: number;
  error: string | null;
  extra_installed: boolean;
  ca_fingerprint: string | null;
  devices: { id: string; name: string; created_at: string; last_seen: string | null }[];
}

export interface Pairing {
  url: string;
  expires_in: number;
  qr_svg: string;
}

export function useRemote() {
  return useQuery({
    queryKey: ["remote"],
    queryFn: () => api<RemoteStatus>("/api/remote"),
    // a newly paired phone appears in the list
    refetchInterval: (q) => (q.state.data?.running ? 5000 : false),
  });
}

export function useRemoteActions() {
  const qc = useQueryClient();
  const done = (d: RemoteStatus) => qc.setQueryData(["remote"], d);
  return {
    start: useMutation({ mutationFn: () => api<RemoteStatus>("/api/remote/start", { method: "POST" }), onSuccess: done }),
    stop: useMutation({ mutationFn: () => api<RemoteStatus>("/api/remote/stop", { method: "POST" }), onSuccess: done }),
    pairing: useMutation({ mutationFn: () => api<Pairing>("/api/remote/pairing", { method: "POST" }) }),
    remove: useMutation({
      mutationFn: (id: string) => api<RemoteStatus>(`/api/remote/devices/${id}`, { method: "DELETE" }),
      onSuccess: done,
    }),
  };
}
