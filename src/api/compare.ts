import { useQuery } from "@tanstack/react-query";
import { api } from "./client";
import type { TargetProvider } from "./llama";
import type { Message } from "./types";

export interface CompareTarget {
  provider: TargetProvider;
  model: string;
}

export interface CompareRun {
  id: string;
  title: string;
  system_prompt: string;
  targets: CompareTarget[];
  prompt: string;
  prompt_message_id: string | null;
  /** Answers in the order they were written (one per target that has run). */
  answers: Message[];
  created_at: string;
}

export interface CompareSummary {
  id: string;
  title: string;
  targets: CompareTarget[];
  created_at: string;
}

export function useCompareRuns() {
  return useQuery({ queryKey: ["compare"], queryFn: () => api<CompareSummary[]>("/api/compare") });
}

export const createCompare = (prompt: string, system_prompt: string, targets: CompareTarget[]) =>
  api<CompareRun>("/api/compare", { method: "POST", body: JSON.stringify({ prompt, system_prompt, targets }) });

export const getCompare = (id: string) => api<CompareRun>(`/api/compare/${id}`);

export const deleteCompare = (id: string) => api<{ deleted: string }>(`/api/chats/${id}`, { method: "DELETE" });

/** Match saved answers to targets: the n-th answer from a provider/model belongs to its n-th target. */
export function answersByTarget(run: CompareRun): (Message | null)[] {
  const used = new Set<string>();
  return run.targets.map((t) => {
    const m = run.answers.find((a) => !used.has(a.id) && a.provider === t.provider && a.model === t.model);
    if (m) used.add(m.id);
    return m ?? null;
  });
}
