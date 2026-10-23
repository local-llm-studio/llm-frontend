import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./client";
import type { ModelInfo, ProviderName } from "./types";

export interface KnowledgeStatus {
  installed: boolean;
  missing_module: string | null;
  install_command: string;
  embed_provider: ProviderName;
  embed_model: string;
  top_k: number;
  documents: number;
  /** Documents indexed with another embedding model (not searched until re-indexed). */
  stale: number;
}

export interface KnowledgeDoc {
  id: string;
  name: string;
  status: "indexing" | "ready" | "error";
  error: { code: string; params: Record<string, unknown> } | null;
  size_bytes: number | null;
  mime: string | null;
  chunk_count: number;
  embed_model: string | null;
  stale: boolean;
  progress: { done: number; total: number } | null;
  created_at: string;
}

/** An excerpt given to the model; also what the search test returns. */
export interface SourceItem {
  n: number;
  /** Phase 11: "web" for a page found on the web (with its url); absent for a document part. */
  kind?: "web";
  url?: string;
  document_id: string;
  name: string;
  part: number;
  text: string;
  score: number;
}

export interface Sources {
  items: SourceItem[];
  /** Why no excerpts could be found (e.g. EMBED_MODEL_NOT_SET); the reply still ran. */
  error: string | null;
  /** Phase 11 web search: the search text the model wrote, and why the search failed. */
  web_query?: string;
  web_error?: string;
  /** Phase 13: a project's own documents were read in full (they fit the context); part 0 = whole file */
  whole?: boolean;
}

/** Documents (also what a whole folder adds to a project). */
export const DOCUMENT_ACCEPT = ".pdf,.txt,.md,.docx,.xlsx,.pptx";
/** Files chosen one by one may also be photos of pages, read by OCR (Phase 14; Settings › System). */
export const ACCEPT = `${DOCUMENT_ACCEPT},.png,.jpg,.jpeg,.webp`;

export function useKnowledgeStatus() {
  return useQuery({ queryKey: ["knowledge", "status"], queryFn: () => api<KnowledgeStatus>("/api/knowledge/status") });
}

/** Polled every second while a document is being indexed. */
/** The Documents page's documents; with `projectId`, that project's own ones too. */
export function useDocuments(enabled = true, projectId?: string) {
  return useQuery({
    queryKey: ["knowledge", "documents", projectId ?? null],
    queryFn: () => api<KnowledgeDoc[]>(projectId ? `/api/knowledge/documents?project=${encodeURIComponent(projectId)}` : "/api/knowledge/documents"),
    enabled,
    refetchInterval: (q) => (q.state.data?.some((d) => d.status === "indexing") ? 1000 : false),
  });
}

export function useEmbeddingModels(provider: ProviderName) {
  return useQuery({
    queryKey: ["embedding-models", provider],
    queryFn: () => api<ModelInfo[]>(`/api/providers/${provider}/embedding-models`),
    retry: false,
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ["knowledge"] });
}

/** Uploads one file as the raw request body; indexing starts on the server. */
/** `projectId`: the file is that project's own (from its folder), not on the Documents page. */
export async function uploadDocument(file: File, projectId?: string): Promise<KnowledgeDoc> {
  const project = projectId ? `&project=${encodeURIComponent(projectId)}` : "";
  const res = await fetch(`/api/knowledge/documents?filename=${encodeURIComponent(file.name)}${project}`, {
    method: "POST",
    body: file,
  }).catch(() => {
    throw new ApiError("NETWORK");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: res.status }, res.status);
  return data as KnowledgeDoc;
}

export function useDeleteDocument() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<{ deleted: string }>(`/api/knowledge/documents/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export function useReindex() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string | null) =>
      api(id ? `/api/knowledge/documents/${id}/reindex` : "/api/knowledge/reindex", { method: "POST" }),
    onSuccess: refresh,
  });
}

export const searchKnowledge = (q: string) =>
  api<SourceItem[]>("/api/knowledge/search", { method: "POST", body: JSON.stringify({ q }) });
