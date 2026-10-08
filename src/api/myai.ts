import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { FilePayload } from "./io";
import type { ChatDetail, ChatParams } from "./types";

/** How the model is made: from zero, from a downloaded model, or taught by another AI. */
export type AIMethod = "scratch" | "finetune" | "distill";
export type AIStatus = "draft" | "ready" | "archived";
export type BaseProvider = "ollama" | "lmstudio";
export type TeacherProvider = BaseProvider | "myai";

export interface AIDraft {
  name: string;
  method: AIMethod;
  base_provider: BaseProvider | null;
  base_model: string | null;
  teacher_provider: TeacherProvider | null;
  teacher_model: string | null;
  system_prompt: string;
  params: ChatParams;
  use_knowledge: boolean;
  use_memory: boolean;
  agent_mode: boolean;
  pivot_lang: "" | "en" | "th";
  license_note: string;
}

export interface MyAI extends AIDraft {
  id: string;
  slug: string;
  status: AIStatus;
  folder: string;
  version: number;
  trained: boolean;
  /** Why a chat cannot use it now (an error code), or null. */
  unusable_reason: string | null;
  versions?: { id: string; version: number; kind: string; notes: string; sha256: string | null; created_at: string }[];
  created_at: string;
  updated_at: string;
}

export const BLANK_AI: AIDraft = {
  name: "",
  method: "finetune",
  base_provider: null,
  base_model: null,
  teacher_provider: null,
  teacher_model: null,
  system_prompt: "",
  params: {},
  use_knowledge: false,
  use_memory: true,
  agent_mode: false,
  pivot_lang: "",
  license_note: "",
};

const KEY = ["myai"];

export function useMyAIs() {
  return useQuery({ queryKey: KEY, queryFn: () => api<{ root: string; items: MyAI[] }>("/api/myai") });
}

function useInvalidate() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: KEY });
}

export function useSaveAI() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: ({ id, draft }: { id?: string; draft: AIDraft }) =>
      api<MyAI>(id ? `/api/myai/${id}` : "/api/myai", { method: id ? "PUT" : "POST", body: JSON.stringify(draft) }),
    onSuccess: done,
  });
}

export function useDuplicateAI() {
  const done = useInvalidate();
  return useMutation({ mutationFn: (id: string) => api<MyAI>(`/api/myai/${id}/duplicate`, { method: "POST" }), onSuccess: done });
}

export function useSetAIStatus() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AIStatus }) =>
      api<MyAI>(`/api/myai/${id}/status`, { method: "POST", body: JSON.stringify({ status }) }),
    onSuccess: done,
  });
}

export const deletePreview = (id: string) =>
  api<{ folder: string; exists: boolean; files: number; bytes: number; chats: number }>(`/api/myai/${id}/delete-preview`);

export function useDeleteAI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, deleteFiles }: { id: string; deleteFiles: boolean }) =>
      api<{ deleted: string; files_deleted: boolean }>(`/api/myai/${id}?delete_files=${deleteFiles}`, { method: "DELETE" }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY });
      void qc.invalidateQueries({ queryKey: ["chat"] });
    },
  });
}

export async function exportAIs(): Promise<FilePayload> {
  const data = await api<unknown>("/api/myai/export");
  return { filename: "my-ai.json", mime: "application/json", content: JSON.stringify(data, null, 2) };
}

export function useImportAIs() {
  const done = useInvalidate();
  return useMutation({
    mutationFn: (text: string) => api<{ imported: number; skipped: number }>("/api/myai/import", { method: "POST", body: text }),
    onSuccess: done,
  });
}

/** A new chat that uses this AI. */
export function useChatWithAI() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (aiId: string) => {
      const chat = await api<ChatDetail>("/api/chats", { method: "POST" });
      return api<ChatDetail>(`/api/chats/${chat.id}`, { method: "PATCH", body: JSON.stringify({ ai_id: aiId }) });
    },
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}

/** A training run that training/export.py wrote to the AI's folder (versions/<run>/version.json). */
export interface AIExport {
  run: string;
  file: string | null;
  bytes: number | null;
  base_model: string | null;
  measured: { seconds?: number; vram_peak_bytes?: number; steps?: number } | null;
  ollama_model: string | null;
  registered: boolean;
}

export function useExports(id: string) {
  return useQuery({ queryKey: [...KEY, id, "exports"], queryFn: () => api<AIExport[]>(`/api/myai/${id}/exports`) });
}

/** Checks the file's SHA-256 and that Ollama has the model, then it is a trained version. */
export function useRegisterExport(id: string) {
  const done = useInvalidate();
  return useMutation({
    mutationFn: (run: string) => api<MyAI>(`/api/myai/${id}/register`, { method: "POST", body: JSON.stringify({ run }) }),
    onSuccess: done,
  });
}
