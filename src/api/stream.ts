// Reads the backend's Server-Sent Events from a POST request (EventSource only supports GET).
import type { ChatAgentState, PendingCall, ToolCallRecord } from "./agent";
import { ApiError } from "./client";
import type { Message, StreamResult } from "./types";

export interface StreamHandlers {
  onStart: (data: { user_message: Message; assistant_message: Message; agent?: ChatAgentState }) => void;
  onDelta: (text: string) => void;
  /** A piece of the model's thinking before (or between) its answers. */
  onThinking?: (text: string) => void;
  onDone: (result: StreamResult) => void;
  onError: (code: string, params: Record<string, unknown>, result?: StreamResult) => void;
  /** Older messages are being summarized before the reply starts (long chats). */
  onSummarizing?: () => void;
  /** the search text; null when the model decided no search was needed */
  onSearchingWeb?: (query: string | null) => void;
  onResearching?: (step: { step: "plan" | "search" | "read"; query?: string; title?: string; n?: number; total?: number }) => void;
  /** Sent after "done" when the model named a new chat. */
  onTitle?: (title: string) => void;
  /** After "done": facts the model suggested remembering (the saved answer no longer has the tags). */
  onMemory?: () => void;
  /** Lao pivot translation in progress: the question, then the answer. */
  onTranslating?: (step: "question" | "answer") => void;
  /** The answer was translated back to Lao (saved). */
  onTranslated?: () => void;
  /** Phase 12 run_python: the app runs the code and posts the output back (nonce) */
  onClientExec?: (p: { id: string; nonce: string; tool: string; args: { code?: string } }) => void;
  /** Agent mode: a tool call waits for the user's decision. */
  onToolPending?: (call: PendingCall) => void;
  /** Agent mode: a call is running, or has an outcome (done, denied, failed…). */
  onToolUpdate?: (call: ToolCallRecord) => void;
}

export async function postStream(path: string, body: unknown, handlers: StreamHandlers, signal?: AbortSignal) {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
    throw new ApiError("NETWORK");
  }
  if (!res.ok || !res.body) {
    const err = (await res.json().catch(() => null))?.error;
    throw new ApiError(err?.code ?? "UNKNOWN", err?.params ?? { code: res.status }, res.status);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    let chunk: ReadableStreamReadResult<string>;
    try {
      chunk = await reader.read();
    } catch {
      return; // aborted or connection closed; the backend keeps what was received
    }
    if (chunk.done) break;
    buffer += chunk.value;
    let sep: number;
    while ((sep = buffer.indexOf("\n\n")) >= 0) {
      dispatch(buffer.slice(0, sep), handlers);
      buffer = buffer.slice(sep + 2);
    }
  }
}

function dispatch(block: string, h: StreamHandlers) {
  let event = "message";
  let data = "";
  for (const line of block.split("\n")) {
    if (line.startsWith("event: ")) event = line.slice(7);
    else if (line.startsWith("data: ")) data += line.slice(6);
  }
  const payload = data ? JSON.parse(data) : {};
  if (event === "start") h.onStart(payload);
  else if (event === "delta") h.onDelta(payload.text);
  else if (event === "thinking") h.onThinking?.(payload.text ?? "");
  else if (event === "done") h.onDone(payload.message);
  else if (event === "error") h.onError(payload.code, payload.params ?? {}, payload.message);
  else if (event === "summarizing") h.onSummarizing?.();
  else if (event === "searching_web") h.onSearchingWeb?.(payload.skipped ? null : (payload.query ?? ""));
  else if (event === "researching") h.onResearching?.(payload);
  else if (event === "title") h.onTitle?.(payload.title);
  else if (event === "memory") h.onMemory?.();
  else if (event === "translating") h.onTranslating?.(payload.step);
  else if (event === "translated") h.onTranslated?.();
  else if (event === "tool_pending") h.onToolPending?.(payload);
  else if (event === "tool_client_exec") h.onClientExec?.(payload);
  else if (event === "tool_running" || event === "tool_result") h.onToolUpdate?.(payload);
}
