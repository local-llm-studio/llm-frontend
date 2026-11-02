import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export interface MemoryFact {
  id: string;
  text: string;
  tags: string[];
  enabled: boolean;
  source_chat_id: string | null;
  /** a project's memory: used only in that project's chats; null = every chat */
  project_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface MemoryDraft {
  text: string;
  tags?: string[];
  enabled?: boolean;
  /** Save even though it looks like a password, key or ID number (the user chose to). */
  confirm?: boolean;
  /** Accepting a fact the model proposed under this reply. */
  from_message_id?: string;
  proposal?: string;
  /** with set_project: the project it belongs to (null = every chat); otherwise kept as it is */
  project_id?: string | null;
  set_project?: boolean;
}

export function useMemories(q = "") {
  return useQuery({
    queryKey: ["memories", q],
    queryFn: () => api<MemoryFact[]>(`/api/memories${q ? `?q=${encodeURIComponent(q)}` : ""}`),
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return (chatId?: string) => {
    void qc.invalidateQueries({ queryKey: ["memories"] });
    if (chatId) void qc.invalidateQueries({ queryKey: ["chat", chatId] });
  };
}

export function useSaveMemory() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, draft }: { id?: string; draft: MemoryDraft; chatId?: string }) =>
      api<MemoryFact>(id ? `/api/memories/${id}` : "/api/memories", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(draft),
      }),
    onSuccess: (_d, v) => refresh(v.chatId),
  });
}

export function useDeleteMemory() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api(`/api/memories/${id}`, { method: "DELETE" }),
    onSuccess: () => refresh(),
  });
}

export function useDismissProposal() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ messageId, proposal }: { messageId: string; proposal: string; chatId: string }) =>
      api(`/api/messages/${messageId}/memory-proposals/dismiss`, { method: "POST", body: JSON.stringify({ proposal }) }),
    onSuccess: (_d, v) => refresh(v.chatId),
  });
}
