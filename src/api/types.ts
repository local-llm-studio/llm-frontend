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
  provider: ProviderName | null;
  duration_ms: number | null;
  tokens_per_sec: number | null;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  rating: number | null;
  error_code: string | null;
  created_at: string;
  version?: { index: number; count: number; ids: string[] };
}

export interface ChatParams {
  temperature?: number;
  max_tokens?: number;
  num_ctx?: number;
}

export interface ChatSummary {
  id: string;
  kind: "chat" | "compare";
  title: string;
  system_prompt: string;
  provider: ProviderName | null;
  model: string | null;
  params: ChatParams;
  active_leaf_id: string | null;
  pinned: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ChatDetail extends ChatSummary {
  messages: Message[];
}

export interface Capabilities {
  can_pull: boolean;
  can_delete: boolean;
  can_list_loaded: boolean;
  can_unload: boolean;
  context_per_request: boolean;
  embeddings: boolean;
  tool_calling: boolean;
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
}
