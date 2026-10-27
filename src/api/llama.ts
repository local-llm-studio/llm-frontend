import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useModels, useProviders } from "./chats";
import { api } from "./client";
import type { ModelInfo, ProviderName } from "./types";

/** Where Compare and Evaluate can send a question: LM Studio, Ollama, or the engine in the app
 * (a trained My AI file, by its file name). */
export type TargetProvider = ProviderName | "llamacpp";

export interface LlamaModel {
  name: string;
  ai_id: string;
  ai_name: string;
  version: number;
  bytes: number;
}

export function useLlamaModels(enabled = true) {
  return useQuery({ queryKey: ["llama-models"], queryFn: () => api<LlamaModel[]>("/api/llama/models"), enabled });
}

/** The providers Compare and Evaluate offer: the engine in the app too, once it is downloaded and
 * a trained My AI file exists. */
export function useTargetProviders(): TargetProvider[] {
  const providers = useProviders().data ?? [];
  const engine = useLlamaStatus().data;
  const files = useLlamaModels(!!engine?.installed).data;
  const any = Array.isArray(files) && files.length > 0;
  return [...(Array.isArray(providers) ? providers : []).map((p) => p.name), ...(engine?.installed && any ? (["llamacpp"] as const) : [])];
}

/** The models of one target provider (the engine's: the My AI files). */
export function useTargetModels(provider: TargetProvider | null) {
  const builtin = provider === "llamacpp";
  const real = useModels(builtin ? null : provider);
  const files = useLlamaModels(builtin);
  if (!builtin) return real;
  const list = Array.isArray(files.data) ? files.data : undefined;
  const data: ModelInfo[] | undefined = list?.map((m) => ({ name: m.name, size_bytes: m.bytes, context_length: null }));
  return { ...files, data };
}

/** The built-in engine for My AI (llama.cpp's llama-server, Settings › My AI). */
export interface LlamaStatus {
  installed: boolean;
  version: string;
  bytes: number;
  running: boolean;
  model: string | null;
  download: {
    state: "idle" | "downloading" | "done" | "failed";
    bytes: number;
    total: number;
    error: { code: string; params: Record<string, unknown> } | null;
  };
}

export function useLlamaStatus(enabled = true) {
  return useQuery({
    queryKey: ["llama-status"],
    enabled,
    queryFn: () => api<LlamaStatus>("/api/llama/status"),
    refetchInterval: (q) => (q.state.data?.download?.state === "downloading" ? 1500 : 10_000),
  });
}

export function useLlamaSetup() {
  const qc = useQueryClient();
  const set = (d: LlamaStatus) => qc.setQueryData(["llama-status"], d);
  return {
    download: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama/download", { method: "POST" }), onSuccess: set }),
    stop: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama/stop", { method: "POST" }), onSuccess: set }),
    remove: useMutation({ mutationFn: () => api<LlamaStatus>("/api/llama", { method: "DELETE" }), onSuccess: set }),
  };
}
