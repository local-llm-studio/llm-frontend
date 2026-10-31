import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { FilePayload } from "./io";

/** Totals for one model, one day, or everything (built from the saved replies). */
export interface StatsRow {
  replies: number;
  prompt_tokens: number;
  completion_tokens: number;
  avg_tokens_per_sec: number | null;
  avg_duration_ms: number | null;
  errors: number;
  /** answers rated 👍 / 👎 in chats (an older app server leaves them out) */
  good?: number;
  bad?: number;
}

export interface Stats {
  models: (StatsRow & { provider: string; model: string })[];
  days: (StatsRow & { day: string })[];
  total: StatsRow;
}

export interface StatsRange {
  date_from?: string;
  date_to?: string;
}

const qs = (r: StatsRange) => {
  const p = new URLSearchParams();
  if (r.date_from) p.set("date_from", r.date_from);
  if (r.date_to) p.set("date_to", r.date_to);
  const s = p.toString();
  return s ? `?${s}` : "";
};

export function useStats(range: StatsRange) {
  return useQuery({
    queryKey: ["stats", range],
    queryFn: () => api<Stats>(`/api/stats${qs(range)}`),
    placeholderData: keepPreviousData, // keep the numbers on screen while a new range loads
  });
}

export const exportStats = (range: StatsRange) => api<FilePayload>(`/api/stats/export${qs(range)}`);

export function useClearStats() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ cleared: number }>("/api/stats", { method: "DELETE" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["stats"] }),
  });
}
