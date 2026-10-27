import { useQueries, useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { LossPoint, TrainRun } from "./myai";

/** A run on the training board: a run of one of the AIs, with the AI it belongs to. */
export interface BoardRun extends TrainRun {
  ai_id: string;
  ai_name: string;
  /** the newest finished run of the AI's evaluation set that answered with this run's model */
  eval?: { answers: number; good: number; ok: number; bad: number; auto: number | null; at: string | null } | null;
}

/** The key of a run on the board (runs are named per AI). */
export const runKey = (r: { ai_id: string; run: string }) => `${r.ai_id}/${r.run}`;

export function useBoardRuns() {
  return useQuery({ queryKey: ["board-runs"], queryFn: () => api<BoardRun[]>("/api/board/runs"), refetchInterval: 15_000 });
}

/** The chart points of each chosen run; the one being trained is read again every few seconds. */
export function useRunHistories(keys: string[]) {
  return useQueries({
    queries: keys.map((key) => ({
      queryKey: ["board-history", key],
      queryFn: () => api<{ history: LossPoint[]; live: boolean }>(`/api/board/runs/${key}/history`),
      refetchInterval: (q: { state: { data?: { live: boolean } } }) => (q.state.data?.live ? 3000 : false),
    })),
  });
}
