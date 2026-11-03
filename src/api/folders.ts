import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useCreateChat } from "./chats";
import { ApiError, api } from "./client";

/** A folder in the chat list. Deleting it keeps its chats (they move out of it). */
export interface ChatFolder {
  id: string;
  name: string;
  created_at: string;
  /** Projects: added to the system prompt of its chats */
  instructions?: string;
  /** the Knowledge documents its chats search; null: all of them */
  document_ids?: string[] | null;
  /** T-20: a folder on this PC its Agent-mode chats may read (and, with approval, change) */
  root_path?: string | null;
  /** an emoji shown before its name; "" = a folder icon */
  icon?: string;
  /** its part of the work: its chats keep to it, linked projects' chats leave it to it */
  role?: string;
  /** what its new chats start with: a model, or one of My AIs */
  defaults?: ProjectDefaults;
  /** "Summarize the project" (Markdown), and when it was made */
  summary?: string | null;
  summary_at?: string | null;
  /** linked projects (both ways): its chats also use their memories, summaries and documents */
  links?: string[];
}

export interface ProjectDefaults {
  provider?: string;
  model?: string;
  ai_id?: string;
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

export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...body
    }: {
      id: string;
      name?: string;
      instructions?: string;
      icon?: string;
      role?: string;
      defaults?: ProjectDefaults;
      links?: string[];
      document_ids?: string[];
      all_documents?: boolean;
      /** "" removes it */
      root_path?: string;
    }) =>
      api<ChatFolder>(`/api/folders/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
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

/** "Summarize the project": a model on this PC reads its chats (only on this click). */
export function useSummarizeProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, lang }: { id: string; lang: string }) =>
      api<ChatFolder>(`/api/folders/${id}/summary`, { method: "POST", body: JSON.stringify({ lang }) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["folders"] }),
  });
}

/** A new chat, made inside a project when one is given: in its folder, searching its documents
 * when it has its own, and starting with its model or AI. `onOpen` gets the chat's id. */
export function useNewChat() {
  const qc = useQueryClient();
  const create = useCreateChat();
  const folders = useFolders().data;
  const [error, setError] = useState<unknown>(null);
  const start = (projectId: string | null, onOpen: (id: string) => void) => {
    setError(null);
    create.mutate(undefined, {
      onSuccess: async (c) => {
        if (!projectId) return onOpen(c.id);
        const folder = folders?.find((f) => f.id === projectId);
        const d = folder?.defaults ?? {};
        const own = d.ai_id ? { ai_id: d.ai_id } : d.provider && d.model ? { provider: d.provider, model: d.model } : {};
        try {
          await api(`/api/chats/${c.id}`, {
            method: "PATCH",
            body: JSON.stringify({ folder_id: projectId, ...(folder?.document_ids?.length ? { use_knowledge: true } : {}), ...own }),
          });
          void qc.invalidateQueries({ queryKey: ["chats"] });
          onOpen(c.id);
        } catch (e) {
          setError(e);
        }
      },
    });
  };
  return { start, pending: create.isPending, error: error ?? create.error };
}

/** A note in a project's Notes tab: a title and Markdown, written by the user. */
export interface ProjectNote {
  id: string;
  project_id: string;
  icon?: string;
  title: string;
  body: string;
  /** the editor's blocks (JSON); `body` is their Markdown */
  doc?: string | null;
  created_at: string;
  updated_at: string;
}

export function useProjectNotes(projectId: string) {
  return useQuery({ queryKey: ["notes", projectId], queryFn: () => api<ProjectNote[]>(`/api/folders/${projectId}/notes`) });
}

export function useCreateNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...body }: { projectId: string; icon?: string; title: string; body: string }) =>
      api<ProjectNote>(`/api/folders/${projectId}/notes`, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (n) => void qc.invalidateQueries({ queryKey: ["notes", n.project_id] }),
  });
}

export function useSaveNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; icon?: string; title: string; body: string; doc?: string }) =>
      api<ProjectNote>(`/api/notes/${id}`, { method: "PUT", body: JSON.stringify(body) }),
    // the saved note replaces the listed one (no refetch while typing)
    onSuccess: (n) =>
      qc.setQueryData<ProjectNote[]>(["notes", n.project_id], (old) =>
        old ? [n, ...old.filter((x) => x.id !== n.id)] : [n],
      ),
  });
}

export type NoteAIAction = "summarize" | "continue" | "improve" | "translate";

/** AI help in a note, with the project's model (only on the user's click): the text to put in it. */
export function useNoteAI() {
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; action: NoteAIAction; text: string; target?: string }) =>
      api<{ text: string }>(`/api/notes/${id}/ai`, { method: "POST", body: JSON.stringify(body) }),
  });
}

/** A picture put in a note: kept on this PC (the backend checks it is a picture and strips its
 * metadata); the answer is the Markdown link's address. */
export function useUploadNotePicture() {
  return useMutation({
    mutationFn: async ({ projectId, file }: { projectId: string; file: File }) => {
      let res: Response;
      try {
        res = await fetch(`/api/folders/${projectId}/note-files`, { method: "POST", body: file });
      } catch {
        throw new ApiError("NETWORK");
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || typeof data?.url !== "string") {
        throw new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: res.status }, res.status);
      }
      return data.url as string;
    },
  });
}

export function useDeleteNote() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note: ProjectNote) => api<{ deleted: string }>(`/api/notes/${note.id}`, { method: "DELETE" }),
    onSuccess: (_d, note) => void qc.invalidateQueries({ queryKey: ["notes", note.project_id] }),
  });
}
