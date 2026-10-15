import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

/** A folder in the chat list. Deleting it keeps its chats (they move out of it). */
export interface ChatFolder {
  id: string;
  name: string;
  created_at: string;
}

export function useFolders() {
  return useQuery({ queryKey: ["folders"], queryFn: () => api<ChatFolder[]>("/api/folders") });
}

export function useCreateFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => api<ChatFolder>("/api/folders", { method: "POST", body: JSON.stringify({ name }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["folders"] }),
  });
}

export function useRenameFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      api<ChatFolder>(`/api/folders/${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["folders"] }),
  });
}

export function useDeleteFolder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<{ deleted: string }>(`/api/folders/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["folders"] });
      void qc.invalidateQueries({ queryKey: ["chats"] }); // its chats are no longer in it
    },
  });
}
