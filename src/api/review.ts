import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { FilePayload } from "./io";
import type { Correction, CorrectionKind, Message, ReviewQueueItem } from "./types";

export interface NewCorrection {
  message_id?: string;
  question?: string;
  corrected_answer: string;
  kind: CorrectionKind;
  note?: string;
}

export type CorrectionPatch = Partial<Pick<Correction, "question" | "corrected_answer" | "kind" | "note" | "enabled">>;

export interface DatasetOptions {
  sources: ("corrections" | "thumbs_up" | "all_chats")[];
  date_from: string | null;
  date_to: string | null;
  redact: boolean;
  include_system: boolean;
}

/** Ratings and corrections change chats, the queue and the list: refresh them all. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: ["chat"] });
    void qc.invalidateQueries({ queryKey: ["review"] });
  };
}

export function useRateMessage() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: -1 | 1 | null }) =>
      api<Message>(`/api/messages/${id}/rating`, { method: "PUT", body: JSON.stringify({ rating }) }),
    onSuccess: refresh,
  });
}

export function usePinMessage() {
  const qc = useQueryClient();
  return useMutation({
    // note: why it was pinned; left out, the note stays as it is
    mutationFn: ({ id, pinned, note }: { id: string; pinned: boolean; note?: string }) =>
      api<Message>(`/api/messages/${id}/pin`, { method: "PUT", body: JSON.stringify({ pinned, note }) }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["chat"] });
      void qc.invalidateQueries({ queryKey: ["pinned"] });
    },
  });
}

export function useReviewQueue() {
  return useQuery({ queryKey: ["review", "queue"], queryFn: () => api<ReviewQueueItem[]>("/api/review/queue") });
}

export function useCorrections(q: string, kind: CorrectionKind | "") {
  const params = new URLSearchParams();
  if (q.trim()) params.set("q", q.trim());
  if (kind) params.set("kind", kind);
  return useQuery({
    queryKey: ["review", "corrections", q.trim(), kind],
    queryFn: () => api<Correction[]>(`/api/corrections?${params}`),
    placeholderData: (prev) => prev,
  });
}

export function useSaveCorrection() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: NewCorrection) => api<Correction>("/api/corrections", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: refresh,
  });
}

export function useUpdateCorrection() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: CorrectionPatch }) =>
      api<Correction>(`/api/corrections/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: refresh,
  });
}

export function useDeleteCorrection() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<{ deleted: string }>(`/api/corrections/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export const exportDataset = (opts: DatasetOptions) =>
  api<FilePayload & { count: number }>("/api/dataset/export", { method: "POST", body: JSON.stringify(opts) });
