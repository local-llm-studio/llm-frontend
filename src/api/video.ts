import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Video from text or a picture (Phase 14 item 118). */
export interface VideoSetupStatus {
  libraries: boolean;
  model: boolean;
  state: "idle" | "libraries" | "model" | "error";
  error: string | null;
  log: string[];
  model_bytes: number;
  model_total: number;
  model_name: string;
  license: string;
  libraries_gb: number;
}

export interface VideoInfo {
  id: string;
  prompt: string;
  model_prompt: string | null;
  picture: boolean;
  width: number;
  height: number;
  seconds: number;
  steps: number;
  step: number;
  seed: number;
  status: "queued" | "running" | "done" | "failed" | "stopped";
  error_code: string | null;
  error_detail: string | null;
  duration_ms: number | null;
  created_at: string;
  has_file: boolean;
}

export interface VideoRequest {
  prompt: string;
  attachment_id?: string;
  shape: "landscape" | "portrait";
  seconds: 2 | 3 | 4 | 5;
  quality: "fast" | "standard" | "best";
}

export const videoFileUrl = (id: string) => `/api/videos/${id}/file`;

export function useVideoSetup() {
  return useQuery({
    queryKey: ["video-setup"],
    queryFn: () => api<VideoSetupStatus>("/api/video/status"),
    refetchInterval: (q) => (q.state.data && (q.state.data.state === "libraries" || q.state.data.state === "model") ? 2000 : false),
  });
}

export function useVideos() {
  return useQuery({
    queryKey: ["videos"],
    queryFn: () => api<VideoInfo[]>("/api/videos"),
    refetchInterval: (q) => ((q.state.data ?? []).some((v) => v.status === "queued" || v.status === "running") ? 2000 : false),
  });
}

export function useVideoActions() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries({ queryKey: ["videos"] });
  return {
    setup: useMutation({
      mutationFn: () => api<VideoSetupStatus>("/api/video/setup", { method: "POST" }),
      onSuccess: (d) => qc.setQueryData(["video-setup"], d),
    }),
    make: useMutation({
      mutationFn: (body: VideoRequest) => api<VideoInfo>("/api/videos", { method: "POST", body: JSON.stringify(body) }),
      onSuccess: refresh,
    }),
    stop: useMutation({ mutationFn: (id: string) => api(`/api/videos/${id}/stop`, { method: "POST" }), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (id: string) => api(`/api/videos/${id}`, { method: "DELETE" }), onSuccess: refresh }),
  };
}
