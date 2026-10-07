// The reply currently being streamed. Saved data lives in TanStack Query; this store only
// holds the live text until the stream ends and the chat is refetched.
import { create } from "zustand";
import { ApiError } from "@/api/client";
import { postStream } from "@/api/stream";
import type { Message } from "@/api/types";
import type { SettingsResponse } from "@/api/settings";
import { queryClient } from "@/lib/queryClient";
import { useVoice } from "./voice";

interface StreamState {
  chatId: string | null;
  userMessage: Message | null;
  assistant: Message | null;
  /** The model is reasoning; no answer text yet. */
  thinking: boolean;
  /** Older messages are being summarized before the reply starts. */
  summarizing: boolean;
  /** Error raised before the stream started (e.g. NO_MODEL_SELECTED). */
  startError: ApiError | null;
  controller: AbortController | null;
  send: (chatId: string, content: string) => Promise<void>;
  regenerate: (chatId: string, messageId: string) => Promise<void>;
  edit: (chatId: string, messageId: string, content: string) => Promise<void>;
  stop: () => Promise<void>;
  clearError: () => void;
}

export const useStream = create<StreamState>((set, get) => {
  async function run(chatId: string, path: string, body?: unknown) {
    if (get().controller) return; // one reply at a time
    const controller = new AbortController();
    set({ chatId, userMessage: null, assistant: null, thinking: false, summarizing: false, startError: null, controller });
    const refresh = () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ["chat", chatId] }),
        queryClient.invalidateQueries({ queryKey: ["chats"] }),
      ]);
    // The reply is saved at "done"; the stream may stay open a little longer for the chat title,
    // so the composer is released then rather than when the stream closes.
    let released = false;
    const release = async () => {
      if (released) return;
      released = true;
      await refresh();
      if (get().controller === controller)
        set({ chatId: null, userMessage: null, assistant: null, thinking: false, summarizing: false, controller: null });
    };
    try {
      await postStream(
        path,
        body,
        {
          onStart: (d) => set({ userMessage: d.user_message, assistant: d.assistant_message, summarizing: false }),
          onDelta: (text) => {
            const a = get().assistant;
            if (a) set({ assistant: { ...a, content: a.content + text } });
          },
          onThinking: () => set({ thinking: true }),
          onSummarizing: () => set({ summarizing: true }),
          onTitle: () => void refresh(),
          onDone: (result) => {
            void release();
            const settings = queryClient.getQueryData<SettingsResponse>(["settings"]);
            if (settings?.values["voice.read_aloud"] && result.status === "complete" && result.content) {
              void useVoice.getState().speak(result.content);
            }
          },
          onError: () => {}, // the saved message carries status and error_code
        },
        controller.signal,
      );
    } catch (e) {
      set({ startError: e instanceof ApiError ? e : new ApiError("UNKNOWN") });
    } finally {
      await release();
    }
  }

  return {
    chatId: null,
    userMessage: null,
    assistant: null,
    thinking: false,
    summarizing: false,
    startError: null,
    controller: null,
    send: (chatId, content) => run(chatId, `/api/chats/${chatId}/messages`, { content }),
    regenerate: (chatId, messageId) => run(chatId, `/api/messages/${messageId}/regenerate`),
    edit: (chatId, messageId, content) => run(chatId, `/api/messages/${messageId}/edit`, { content }),
    stop: async () => {
      const { assistant, controller } = get();
      if (assistant) {
        // Ask the server to stop; the stream then ends normally with status "stopped".
        const ok = await fetch(`/api/messages/${assistant.id}/stop`, { method: "POST" }).then(
          (r) => r.ok,
          () => false,
        );
        if (ok) return;
      }
      controller?.abort();
    },
    clearError: () => set({ startError: null }),
  };
});
