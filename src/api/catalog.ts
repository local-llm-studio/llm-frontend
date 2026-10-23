import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";
import type { PullJob } from "./models";
import type { ProviderName } from "./types";

export interface CatalogModel {
  /** Hugging Face repository (LM Studio list, Ollama hf.co entries use `model`). */
  repo?: string;
  /** Ollama: the name to pull (official library name or hf.co/...). */
  model?: string;
  /** A model with this name is already on the PC (best effort). */
  installed: boolean;
  name: string;
  kind: "chat" | "embedding";
  /** The Q4_K_M file, in bytes. */
  size: number;
  license: string | null;
  tags: string[];
  /** The file type to download when the repository has no Q4_K_M (e.g. Q8_0, MXFP4). */
  quant?: string;
}

export interface SearchResult {
  repo: string;
  downloads: number | null;
  likes: number | null;
  kind: "chat" | "embedding";
  license: string | null;
}

export interface RepoFiles {
  repo: string;
  license: string | null;
  vision: boolean;
  files: { quantization: string; size: number }[];
  default: string | null;
}

export function useRecommended(provider: ProviderName) {
  return useQuery({
    queryKey: ["catalog", provider],
    queryFn: () =>
      api<{ models: CatalogModel[]; quantization: string; reachable: boolean }>(`/api/catalog?provider=${provider}`),
  });
}

/** Only runs for a query the user submitted (it asks huggingface.co). */
export function useCatalogSearch(q: string) {
  return useQuery({
    queryKey: ["catalog", "search", q],
    queryFn: () => api<SearchResult[]>(`/api/catalog/search?q=${encodeURIComponent(q)}`),
    enabled: q.length >= 2,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useRepoFiles(repo: string | null) {
  return useQuery({
    queryKey: ["catalog", "files", repo],
    queryFn: () => api<RepoFiles>(`/api/catalog/files?repo=${encodeURIComponent(repo ?? "")}`),
    enabled: !!repo,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useCatalogDownload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { provider: ProviderName; repo?: string; model?: string; quantization?: string }) =>
      api<PullJob>("/api/catalog/download", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pulls"] }),
  });
}

export const catalogKey = (m: CatalogModel) => m.model ?? m.repo ?? "";
