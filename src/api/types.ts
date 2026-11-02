import type { ToolCallRecord } from "./agent";
import type { AttachmentInfo } from "./attachments";
import type { Sources } from "./knowledge";

export type ProviderName = "ollama" | "lmstudio";
export type MessageStatus = "streaming" | "complete" | "stopped" | "error" | "interrupted";

export interface Message {
  id: string;
  chat_id: string;
  parent_id: string | null;
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  status: MessageStatus;
  model: string | null;
  /** "llamacpp": answered by the built-in engine (a My AI in Settings › My AI) */
  provider: ProviderName | "llamacpp" | null;
  duration_ms: number | null;
  tokens_per_sec: number | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  rating: number | null;
  error_code: string | null;
  /** Document excerpts given to the model for this reply ("Use my documents"). */
  sources?: Sources | null;
  /** Agent mode: the tool calls the model proposed in this reply, in order. */
  tool_calls?: ToolCallRecord[];
  /** Files and images on a user message. */
  attachments?: AttachmentInfo[];
  /** Facts the model suggested remembering; saved only if the user accepts. */
  memory_proposals?: string[];
  /** Suggested next questions (null until asked for) */
  followups?: string[] | null;
  /** The skill(s) used for this answer */
  skills?: string[] | null;
  /** Lao pivot translation: the question as sent to the model, or the model's answer before translation. */
  pivot?: { lang: "en" | "th"; pivot?: string; original?: string } | null;
  /** The model's thinking before its answer (never sent back to it), and how long it took. */
  reasoning?: string | null;
  reasoning_ms?: number | null;
  /** From the request to the model's first piece: loading the model and reading the prompt. */
  first_token_ms?: number | null;
  /** The error's details (e.g. what the picture program said), with error_code */
  error_params?: Record<string, unknown> | null;
  /** Loading the model, when the provider says (Ollama) */
  load_ms?: number | null;
  /** Characters per part of the prompt, whether reference text was cut, the context size */
  prompt_parts?: PromptParts | null;
  pinned?: boolean; // shown in the strip at the top of the chat
  pin_note?: string | null; // why it was pinned (Pinned page)
  /** "voice" when the user message came from speech. */
  input_source?: "text" | "voice";
  /** How many corrected answers were given to the model for this reply. */
  corrections_used: number | null;
  /** The user's corrected answer; set on assistant messages in a chat's detail. */
  correction?: Pick<Correction, "id" | "corrected_answer" | "kind" | "note" | "enabled"> | null;
  created_at: string;
  version?: { index: number; count: number; ids: string[] };
}

export interface ChatParams {
  temperature?: number;
  max_tokens?: number;
  num_ctx?: number;
  /** "off": answer without thinking first; "auto": the app decides per question;
   * not set: think the model's own way ("on") */
  think?: "off" | "auto";
}

export interface ChatSummary {
  id: string;
  /** The chat list folder it is in, if any. */
  folder_id?: string | null;
  kind: "chat" | "compare";
  title: string;
  system_prompt: string;
  provider: ProviderName | null;
  model: string | null;
  params: ChatParams;
  active_leaf_id: string | null;
  pinned: boolean;
  /** Replies see corrected answers to similar questions (Review page). */
  use_corrections: boolean;
  /** Replies get excerpts from the Knowledge page documents. */
  use_knowledge: boolean;
  /** Search the web before answering (pages are sent to the model as untrusted sources). */
  use_web: boolean;
  /** Not listed, searched or saved to files; no memories; deleted when left */
  temporary?: boolean;
  /** Agent mode: the model may propose tool calls (off by default). */
  agent_mode: boolean;
  /** Approved long-term memories go into this chat's system prompt. */
  use_memory: boolean;
  /** In a project: the user's notes of the project go into this chat's system prompt. */
  use_notes?: boolean;
  /** Lao pivot translation: "" off, or the language the model works in. */
  pivot_lang: "" | "en" | "th";
  /** "Allow for this chat" choices made in the confirmation dialog. */
  agent_grants: { tools: string[]; folders: string[]; auto?: boolean } | null;
  /** My AI: the AI and version this chat uses; while set, its settings are locked. */
  ai_id: string | null;
  ai_version_id: string | null;
  /** Older messages folded into a summary for the model (long chats). */
  summary: string | null;
  summary_upto_id: string | null;
  /** Set on a chat made with Branch. */
  parent_chat_id: string | null;
  branched_from_message_id: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
  /** In the list: the newest message's time (the chat's own when it has none); the list's order */
  last_message_at?: string;
}

export interface ChatDetail extends ChatSummary {
  parent_chat_title: string | null;
  messages: Message[];
}

export interface Capabilities {
  can_pull: boolean;
  can_delete: boolean;
  can_list_loaded: boolean;
  can_unload: boolean;
  can_cancel_pull: boolean;
  context_per_request: boolean;
  embeddings: boolean;
  tool_calling: boolean;
  /** A request ending with an answer continues it ("Continue"). */
  continue_reply?: boolean;
}

export interface ProviderInfo {
  name: ProviderName;
  base_url: string;
  reachable: boolean;
  capabilities: Capabilities;
}

export interface ModelInfo {
  name: string;
  size_bytes: number | null;
  /** Loaded instance's context window, else the model maximum (LM Studio only). */
  context_length: number | null;
}

/** Result sent with the final "done" or "error" stream event. */
export interface StreamResult {
  id: string;
  content: string;
  status: MessageStatus;
  duration_ms: number;
  tokens_per_sec: number | null;
  error_code: string | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
}

export interface SearchResult {
  chat_id: string;
  title: string;
  updated_at: string;
  /** null when the chat title matched */
  message_id: string | null;
  role: "user" | "assistant" | null;
  /** Matches are wrapped in  …  */
  snippet: string | null;
  /** a project's chat: it opens in that project */
  project_id?: string | null;
}

/** A project's note found by the chat list's search. */
export interface NoteSearchResult {
  note_id: string;
  project_id: string;
  title: string;
  updated_at: string;
  snippet: string;
}

export type CorrectionKind = "wrong_answer" | "wrong_translation" | "other";

export interface Correction {
  id: string;
  message_id: string | null;
  chat_id: string | null;
  chat_title: string | null;
  question: string;
  original_answer: string;
  corrected_answer: string;
  kind: CorrectionKind;
  note: string;
  enabled: boolean;
  model: string | null;
  provider: ProviderName | null;
  created_at: string;
  updated_at: string;
}

/** An answer rated bad that has no correction yet. */
export interface ReviewQueueItem {
  message: Message;
  question: string;
  chat_id: string;
  chat_title: string;
}

export interface PromptParts {
  parts: Record<string, number>;
  trimmed: boolean;
  context: number | null;
  /** The example bank's examples this answer was shown (question start, similarity) */
  examples?: { question: string; score: number }[];
}
