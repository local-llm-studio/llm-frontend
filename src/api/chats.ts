import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { ChatDetail, ChatParams, ChatSummary, ModelInfo, NoteSearchResult, ProviderInfo, ProviderName, SearchResult } from "./types";

export function useChats() {
  return useQuery({ queryKey: ["chats"], queryFn: () => api<ChatSummary[]>("/api/chats") });
}

export function useChat(id: string | null) {
  return useQuery({
    queryKey: ["chat", id],
    queryFn: () => api<ChatDetail>(`/api/chats/${id}`),
    enabled: !!id,
  });
}

export function useCreateChat() {
  const qc = useQueryClient();
  return useMutation({
    // a temporary chat leaves no trace (not listed, saved or remembered)
    mutationFn: (opts?: { temporary?: boolean }) =>
      api<ChatDetail>("/api/chats", { method: "POST", ...(opts?.temporary ? { body: JSON.stringify({ temporary: true }) } : {}) }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}

export interface ChatPatch {
  title?: string;
  system_prompt?: string;
  provider?: ProviderName;
  model?: string | null;
  params?: ChatParams;
  pinned?: boolean;
  use_corrections?: boolean;
  use_knowledge?: boolean;
  use_web?: boolean;
  agent_mode?: boolean;
  /** Auto mode: reading and opening run without asking (needs Agent mode). */
  agent_auto?: boolean;
  use_memory?: boolean;
  use_notes?: boolean;
  pivot_lang?: "" | "en" | "th";
  /** Use this AI (My AI); null goes back to a plain chat. */
  ai_id?: string | null;
  active_leaf_id?: string;
  /** Chat list folder; null takes it out of its folder. */
  folder_id?: string | null;
}

export function useUpdateChat(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: ChatPatch) =>
      api<ChatDetail>(`/api/chats/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}

/** Provider list with reachability; polled so the status bar stays current. */
export function useProviders() {
  return useQuery({
    queryKey: ["providers"],
    queryFn: () => api<ProviderInfo[]>("/api/providers"),
    refetchInterval: 10_000,
  });
}

export function useModels(provider: ProviderName | null) {
  return useQuery({
    queryKey: ["models", provider],
    queryFn: () => api<ModelInfo[]>(`/api/providers/${provider}/models`),
    enabled: !!provider,
    retry: false,
  });
}

export function useLoadedModels(provider: ProviderName | null, enabled: boolean) {
  return useQuery({
    queryKey: ["loaded", provider],
    queryFn: () => api<string[]>(`/api/providers/${provider}/loaded`),
    enabled: !!provider && enabled,
    refetchInterval: 10_000,
    retry: false,
  });
}

export function useDeleteChat() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ deleted: string }>(`/api/chats/${id}`, { method: "DELETE" }),
    onSuccess: ({ deleted }) => {
      qc.removeQueries({ queryKey: ["chat", deleted] });
      void qc.invalidateQueries({ queryKey: ["chats"] });
      void qc.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useTags() {
  return useQuery({ queryKey: ["tags"], queryFn: () => api<string[]>("/api/tags") });
}

export function useSetTags(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (names: string[]) =>
      api<ChatDetail>(`/api/chats/${id}/tags`, { method: "PUT", body: JSON.stringify({ names }) }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
      void qc.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

/** Switch the chat to another version of a message (and that version's newest branch). */
export function useActivateMessage() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => api<ChatDetail>(`/api/messages/${messageId}/activate`, { method: "POST" }),
    onSuccess: (chat) => qc.setQueryData(["chat", chat.id], chat),
  });
}

/** Projects' notes holding the words (the chat list's search shows them too). */
export function useSearchNotes(q: string) {
  const query = q.trim();
  return useQuery({
    queryKey: ["search-notes", query],
    queryFn: () => api<NoteSearchResult[]>(`/api/search/notes?q=${encodeURIComponent(query)}`),
    enabled: query.length > 0,
    placeholderData: (prev) => prev,
  });
}

export function useSearch(q: string) {
  const query = q.trim();
  return useQuery({
    queryKey: ["search", query],
    queryFn: () => api<SearchResult[]>(`/api/search?q=${encodeURIComponent(query)}`),
    enabled: query.length > 0,
    placeholderData: (prev) => prev,
  });
}

/** New chat with a copy of the conversation up to this message. */
export function useBranch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => api<ChatDetail>(`/api/messages/${messageId}/branch`, { method: "POST" }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}

