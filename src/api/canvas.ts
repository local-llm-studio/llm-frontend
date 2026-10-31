import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { api } from "./client";

/** A document or code edited beside the chat, with versions (last = current). */
export interface CanvasVersion {
  text: string;
  note: string;
  created_at: string;
}

export interface CanvasDoc {
  id: string;
  chat_id: string | null;
  title: string;
  language: string;
  versions: CanvasVersion[];
  updated_at: string;
}

/** Which canvas is open in the side panel. */
export const useCanvasPanel = create<{ openId: string | null; open: (id: string) => void; close: () => void }>((set) => ({
  openId: null,
  open: (openId) => set({ openId }),
  close: () => set({ openId: null }),
}));

/** The canvases made in a chat, last changed first. */
export function useChatCanvases(chatId: string | null) {
  return useQuery({
    queryKey: ["canvases", chatId],
    queryFn: () => api<CanvasDoc[]>(`/api/chats/${chatId}/canvases`),
    enabled: !!chatId,
  });
}

export function useCanvas(id: string | null) {
  return useQuery({ queryKey: ["canvas", id], queryFn: () => api<CanvasDoc>(`/api/canvases/${id}`), enabled: !!id });
}

export function useCanvasActions() {
  const qc = useQueryClient();
  const put = (c: CanvasDoc) => {
    qc.setQueryData(["canvas", c.id], c);
    void qc.invalidateQueries({ queryKey: ["canvases"] });
  };
  return {
    create: useMutation({
      mutationFn: (body: { chat_id: string | null; title: string; language: string; text: string }) =>
        api<CanvasDoc>("/api/canvases", { method: "POST", body: JSON.stringify(body) }),
      onSuccess: put,
    }),
    save: useMutation({
      mutationFn: ({ id, text, note }: { id: string; text: string; note?: string }) =>
        api<CanvasDoc>(`/api/canvases/${id}/versions`, { method: "POST", body: JSON.stringify({ text, note: note ?? "" }) }),
      onSuccess: put,
    }),
    revise: useMutation({
      mutationFn: ({ id, instruction }: { id: string; instruction: string }) =>
        api<CanvasDoc>(`/api/canvases/${id}/revise`, { method: "POST", body: JSON.stringify({ instruction }) }),
      onSuccess: put,
    }),
  };
}

/** Open a new canvas made from a code block or an answer. */
export function useOpenInCanvas() {
  const { create: make } = useCanvasActions();
  const open = useCanvasPanel((s) => s.open);
  return (body: { chat_id: string | null; title: string; language: string; text: string }) =>
    make.mutate(body, { onSuccess: (c) => open(c.id) });
}
