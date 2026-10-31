// The reply currently being streamed. Saved data lives in TanStack Query; this store only
// holds the live text until the stream ends and the chat is refetched.
import { create } from "zustand";
import { ApiError } from "@/api/client";
import { postStream } from "@/api/stream";
import type { ChatAgentState, PendingCall, ToolCallRecord } from "@/api/agent";
import type { ChatDetail, Message } from "@/api/types";
import { chatFiles } from "@/lib/pythonFiles";
import { runPython } from "@/lib/pythonSandbox";
import type { SettingsResponse } from "@/api/settings";
import { queryClient } from "@/lib/queryClient";
import { takeSentences } from "@/lib/speech";
import { useVoice } from "./voice";

/** run_python: run the model's code in the sandbox, post the output back. */
async function runForAgent(
  p: { id: string; nonce: string; args: { code?: string } },
  chatId: string | null,
  onImages: (images: string[]) => void,
) {
  const messages = queryClient.getQueryData<ChatDetail>(["chat", chatId])?.messages ?? [];
  const out = await runPython(String(p.args.code ?? ""), await chatFiles(messages));
  if (out.images.length) onImages(out.images);
  await fetch(`/api/agent/calls/${p.id}/client-result`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ nonce: p.nonce, ...out, images: out.images.slice(0, 5) }),
  }).catch(() => undefined); // the backend then reports a timeout
}

interface StreamState {
  /** run_python: charts drawn for a tool call (shown on its card this session) */
  clientImages: Record<string, string[]>;
  chatId: string | null;
  userMessage: Message | null;
  assistant: Message | null;
  /** The model is reasoning; no answer text yet. */
  thinking: boolean;
  /** When the first piece of thinking arrived (Date.now()), for the live timer. */
  thinkingSince: number | null;
  /** Older messages are being summarized before the reply starts. */
  summarizing: boolean;
  /** Web search before the reply: the search text once the model wrote it. */
  searchingWeb: { query: string } | null;
  /** Deep research step: plan, search n/total (query), read n/total (title). */
  researching: { step: "plan" | "search" | "read"; query?: string; title?: string; n?: number; total?: number } | null;
  /** Lao pivot translation step in progress, if any. */
  translating: "question" | "answer" | null;
  /** Error raised before the stream started (e.g. NO_MODEL_SELECTED). */
  startError: ApiError | null;
  /** Agent mode: whether this reply may use tools, and if not, why. */
  agent: ChatAgentState | null;
  /** Agent mode: calls waiting for the user's decision (the confirmation dialog). */
  pending: PendingCall[];
  controller: AbortController | null;
  send: (
    chatId: string,
    content: string,
    source?: "text" | "voice",
    attachmentIds?: string[],
    research?: boolean,
  ) => Promise<void>;
  /** The dialog answered (or the call ended some other way): stop showing it. */
  dismissPending: (callId: string) => void;
  /** A new version of the answer; `target` answers with another model (the chat keeps its own). */
  regenerate: (chatId: string, messageId: string, target?: { provider: string; model: string }) => Promise<void>;
  /** Go on with a stopped answer: new text is added to the same message. */
  continueReply: (chatId: string, messageId: string) => Promise<void>;
  edit: (chatId: string, messageId: string, content: string) => Promise<void>;
  stop: () => Promise<void>;
  clearError: () => void;
}

export const useStream = create<StreamState>((set, get) => {
  /** Show a tool call under the streaming answer (added, or replaced by its newer state). */
  function putCall(call: ToolCallRecord) {
    const a = get().assistant;
    if (!a) return;
    const calls = a.tool_calls ?? [];
    const next = calls.some((c) => c.id === call.id) ? calls.map((c) => (c.id === call.id ? call : c)) : [...calls, call];
    set({ assistant: { ...a, tool_calls: next } });
  }

  async function run(chatId: string, path: string, body?: unknown) {
    if (get().controller) return; // one reply at a time
    const controller = new AbortController();
    set({
      chatId,
      userMessage: null,
      assistant: null,
      thinking: false,
      thinkingSince: null,
      summarizing: false,
      searchingWeb: null,
      researching: null,
      translating: null,
      startError: null,
      agent: null,
      pending: [],
      controller,
    });
    // Spoken replies while the model writes: finished sentences are queued
    // as they arrive. A Lao pivot answer is translated after it is written, so it is read at the
    // end instead, as before.
    const speech = { token: null as number | null, from: 0, pivot: false };
    const aloud = () =>
      !!queryClient.getQueryData<SettingsResponse>(["settings"])?.values["voice.read_aloud"] ||
      useVoice.getState().conversation ||
      useVoice.getState().speakReplies;
    const speakSoFar = (content: string, final: boolean) => {
      const { speech: text, next } = takeSentences(content, speech.from, final);
      if (!text) return;
      speech.from = next;
      speech.token ??= useVoice.getState().beginSpeech();
      useVoice.getState().enqueueSpeech(text, speech.token);
    };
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
        set({
          chatId: null,
          userMessage: null,
          assistant: null,
          thinking: false,
          thinkingSince: null,
          summarizing: false,
          searchingWeb: null,
          researching: null,
          translating: null,
          agent: null,
          pending: [],
          controller: null,
        });
    };
    try {
      await postStream(
        path,
        body,
        {
          onStart: (d) =>
            set({
              userMessage: d.user_message,
              assistant: d.assistant_message,
              summarizing: false,
              searchingWeb: null,
              researching: null,
              translating: null,
              agent: d.agent ?? null,
            }),
          onClientExec: (p) => void runForAgent(p, get().chatId, (images) =>
            set({ clientImages: { ...get().clientImages, [p.id]: images } }),
          ),
          onToolPending: (call) => {
            putCall(call);
            set({ pending: [...get().pending.filter((p) => p.id !== call.id), call] });
          },
          onToolUpdate: (call) => {
            putCall(call);
            set({ pending: get().pending.filter((p) => p.id !== call.id) });
          },
          onDelta: (text) => {
            const a = get().assistant;
            if (!a) return;
            // the answer starts: show how long the thinking took at once (the browser's count;
            // the saved reply brings the backend's measurement)
            const since = get().thinkingSince;
            const thought = since != null && !a.content && a.reasoning ? { reasoning_ms: Date.now() - since } : {};
            set({ assistant: { ...a, ...thought, content: a.content + text } });
            if (!speech.pivot && aloud()) speakSoFar(a.content + text, false);
          },
          onThinking: (text) => {
            const a = get().assistant;
            set({
              thinking: true,
              thinkingSince: get().thinkingSince ?? Date.now(),
              ...(a && text ? { assistant: { ...a, reasoning: (a.reasoning ?? "") + text } } : {}),
            });
          },
          onSummarizing: () => set({ summarizing: true }),
          onSearchingWeb: (query) => set({ searchingWeb: query === null ? null : { query } }),
          onResearching: (step) => set({ researching: step }),
          onTitle: () => void refresh(),
          onMemory: () => void refresh(),
          onTranslating: (step) => {
            speech.pivot = true;
            set({ translating: step });
          },
          onTranslated: () => {
            set({ translating: null });
            void refresh();
          },
          onDone: (result) => {
            const streamed = get().assistant?.content ?? "";
            void release();
            const settings = queryClient.getQueryData<SettingsResponse>(["settings"]);
            // a voice conversation always reads the reply aloud
            const readAloud = settings?.values["voice.read_aloud"] || useVoice.getState().conversation || useVoice.getState().speakReplies;
            if (readAloud && result.status === "complete" && result.content) {
              // the rest after the last sentence already spoken (all of it for a pivot answer)
              if (speech.pivot || speech.token === null) void useVoice.getState().speak(result.content);
              else speakSoFar(streamed || result.content, true);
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
    thinkingSince: null,
    summarizing: false,
    searchingWeb: null,
    researching: null,
    translating: null,
    startError: null,
    agent: null,
    pending: [],
    controller: null,
    clientImages: {},
    send: (chatId, content, source = "text", attachmentIds = [], research = false) =>
      run(chatId, `/api/chats/${chatId}/messages`, {
        content,
        source,
        attachment_ids: attachmentIds,
        ...(research ? { research: true } : {}),
      }),
    dismissPending: (callId) => set({ pending: get().pending.filter((p) => p.id !== callId) }),
    regenerate: (chatId, messageId, target) => run(chatId, `/api/messages/${messageId}/regenerate`, target),
    continueReply: (chatId, messageId) => run(chatId, `/api/messages/${messageId}/continue`),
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
