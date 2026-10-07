import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type Language = "en" | "lo" | "th";
export type Theme = "system" | "light" | "dark";

export interface SettingsValues {
  "ui.language": Language;
  "ui.theme": Theme;
  "providers.ollama.base_url": string;
  "providers.lmstudio.base_url": string;
  "storage.save_to_files": boolean;
  "chat.last_system_prompt": string;
  "chat.last_provider": string;
  "chat.last_model": string;
  "voice.whisper_model": "tiny" | "base" | "small" | "medium" | "large-v3";
  "voice.idle_unload_minutes": 0 | 5 | 15 | 60;
  "voice.language": "auto" | "lo" | "th" | "en";
  "voice.auto_send": boolean;
  "voice.read_aloud": boolean;
  "voice.mic_mode": "press" | "always";
}

export interface SettingsResponse {
  values: SettingsValues;
  data_dir: string;
}

export interface Health {
  ok: boolean;
  version: string;
  port: number;
}

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: () => api<Health>("/api/health"),
    refetchInterval: 5000,
    retry: false,
  });
}

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: () => api<SettingsResponse>("/api/settings") });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<SettingsValues>) =>
      api<SettingsResponse>("/api/settings", { method: "PATCH", body: JSON.stringify(changes) }),
    onSuccess: (data) => qc.setQueryData(["settings"], data),
  });
}
