import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { ChatDetail } from "./types";

/** Phase 12 item 99: pictures made on this PC with stable-diffusion.cpp. */
export interface ImageStatus {
  engine: boolean;
  models: string[];
  available: { key: string; name: string; bytes: number; license: string }[];
  state: "idle" | "downloading" | "done" | "failed";
  file: string;
  bytes: number;
  total: number;
  error: { code: string; params: Record<string, unknown> } | null;
}

export function useImageStatus() {
  return useQuery({
    queryKey: ["image-status"],
    queryFn: () => api<ImageStatus>("/api/images/status"),
    refetchInterval: (q) => (q.state.data?.state === "downloading" ? 1500 : false),
  });
}

export function useImageSetup() {
  const qc = useQueryClient();
  const set = (d: ImageStatus) => qc.setQueryData(["image-status"], d);
  return {
    download: useMutation({
      mutationFn: (model: string) => api<ImageStatus>("/api/images/download", { method: "POST", body: JSON.stringify({ model }) }),
      onSuccess: set,
    }),
    remove: useMutation({ mutationFn: () => api<ImageStatus>("/api/images", { method: "DELETE" }), onSuccess: set }),
  };
}

export function useMakeImage(chatId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { prompt: string; model: string; size?: number }) =>
      api<ChatDetail>(`/api/chats/${chatId}/images`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}
