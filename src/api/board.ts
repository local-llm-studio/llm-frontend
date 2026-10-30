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

/** A run's chart points and the last lines of its scripts' output (live while it trains). */
export interface RunHistory {
  history: LossPoint[];
  live: boolean;
  log?: string[];
}

/** One run's points and log, to look back at how it trained (fetched once opened). */
export function useRunHistory(key: string, enabled: boolean) {
  return useQuery({ queryKey: ["board-history", key], queryFn: () => api<RunHistory>(`/api/board/runs/${key}/history`), enabled });
}

/** What a run answered: its quick test, and its newest checkpoint's answers when it was asked. */
export interface RunAnswers {
  quick: { question: string; answer: string; language: string | null; problems: string[] }[] | null;
  samples: { step: number; answers: { prompt: string; answer: string }[] } | null;
}

export function useRunAnswers(keys: string[]) {
  return useQueries({
    queries: keys.map((key) => ({
      queryKey: ["board-answers", key],
      queryFn: () => api<RunAnswers>(`/api/board/runs/${key}/answers`),
    })),
  });
}

/** The chart points of each chosen run; the one being trained is read again every few seconds. */
export function useRunHistories(keys: string[]) {
  return useQueries({
    queries: keys.map((key) => ({
      queryKey: ["board-history", key],
      queryFn: () => api<RunHistory>(`/api/board/runs/${key}/history`),
      refetchInterval: (q: { state: { data?: { live: boolean } } }) => (q.state.data?.live ? 3000 : false),
    })),
  });
}
