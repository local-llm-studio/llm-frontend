import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** Phase 12 item 95: a saved prompt, put into the message box with "/" or the Prompts button. */
export interface SavedPrompt {
  id: string;
  title: string;
  text: string;
  updated_at: string;
}

export function usePrompts(enabled = true) {
  return useQuery({ queryKey: ["prompts"], queryFn: () => api<SavedPrompt[]>("/api/prompts"), enabled });
}

export function usePromptActions() {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: ["prompts"] });
  return {
    save: useMutation({
      mutationFn: ({ id, title, text }: { id?: string; title: string; text: string }) =>
        api<SavedPrompt>(id ? `/api/prompts/${id}` : "/api/prompts", {
          method: id ? "PUT" : "POST",
          body: JSON.stringify({ title, text }),
        }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<{ deleted: string }>(`/api/prompts/${id}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}

/** Prompts whose title or text contains every word of the query (any case). */
export function matchPrompts(prompts: SavedPrompt[], query: string): SavedPrompt[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return prompts.filter((p) => words.every((w) => `${p.title} ${p.text}`.toLowerCase().includes(w)));
}
