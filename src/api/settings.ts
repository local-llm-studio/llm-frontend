import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ChatPageName, type Mode, type StudioPageName, useUi } from "@/stores/ui";
import { api } from "./client";

export type Language = "en" | "lo" | "th";
export type Theme = "system" | "light" | "dark";

export interface SettingsValues {
  "ui.language": Language;
  "ui.theme": Theme;
  "ui.mode": Mode;
  "ui.page.chat": ChatPageName;
  "ui.page.studio": StudioPageName;
  /** Chat page: the chat settings panel on the right is shown. */
  "ui.chat_panel": boolean;
  "ui.chat_list"?: boolean;
  /** My AI folders ("" = LM Studio's models folder/my-ai, else DATA_DIR/ais). */
  "myai.folder": string;
  "myai.engine"?: "provider" | "builtin";
  "myai.engine_device"?: "gpu" | "cpu";
  "myai.engine_context"?: 2048 | 4096 | 8192 | 16384 | 32768;
  "providers.ollama.base_url": string;
  "providers.lmstudio.base_url": string;
  /** How long Ollama keeps the chat model loaded after a reply */
  "providers.ollama.keep_alive": "5m" | "30m" | "2h" | "24h";
  "storage.save_to_files": boolean;
  "chat.last_system_prompt": string;
  "chat.last_provider": string;
  "chat.last_model": string;
  "chat.auto_title": boolean;
  /** New chats start with "Search the web" on (the model decides per question) */
  "chat.web_search": boolean;
  /** how answers are laid out: rich (tables, lists, headings when they help) or plain */
  "chat.answer_style": "rich" | "plain";
  /** Suggested next questions under the last answer */
  "chat.followups": boolean;
  /** How new chats think: only when the question needs it, always, or never */
  "chat.think_mode": "auto" | "on" | "off";
  /** New chats use memories */
  "chat.use_memory": boolean;
  /** The model picks a fitting skill for each message */
  "skills.auto": boolean;
  "rag.embed_provider": "ollama" | "lmstudio";
  "rag.embed_model": string;
  "rag.top_k": 2 | 4 | 6 | 8;
  /** web pages one answer reads, and a research report in all */
  "web.pages"?: 3 | 5 | 8 | 10;
  "web.research_pages"?: 4 | 8 | 12 | 16;
  "memory.propose": boolean;
  /** Read-aloud speed for every voice; 1 = normal. */
  "voice.speed": number;
  "desktop.close_to_tray": boolean;
  "desktop.start_with_windows": boolean;
  "desktop.mic_shortcut": string;
  "app.setup_done": boolean;
  "updates.enabled": boolean;
  "updates.feed_url": string;
  "updates.last_check": string;
  "backup.folder": string;
  "backup.schedule": "off" | "daily" | "weekly";
  "backup.keep": 3 | 7 | 14 | 30;
  "backup.include_chat_logs": boolean;
  "backup.include_knowledge": boolean;
  "backup.include_attachments": boolean;
  "backup.include_notes": boolean;
  /** To move to another PC */
  "backup.include_voices": boolean;
  "backup.include_images": boolean;
  "backup.include_myai": boolean;
  "backup.include_myai_models": boolean;
  "backup.last_scheduled": string;
  /** One written form for Lao spellings in the training data */
  "training.lao_normalize"?: boolean;
  "training.stop_gpu_temp"?: number;
  "training.stop_vram_pct"?: number;
  "voice.whisper_model": "small" | "medium" | "large-v3" | "lao-buzzasr";
  /** where speech recognition and the voice engines run */
  "voice.device"?: "auto" | "gpu" | "cpu";
  "voice.idle_unload_minutes": 0 | 5 | 15 | 60;
  "voice.language": "auto" | "lo" | "th" | "en";
  "voice.auto_send": boolean;
  "voice.read_aloud": boolean;
  "voice.mic_mode": "press" | "always";
  "voice.mic_sensitivity": "low" | "medium" | "high";
  "voice.handsfree_idle_minutes": 0 | 5 | 10 | 30;
  "voice.barge_in": boolean;
  /** Rule V-1: listen for the wake phrase while the app runs */
  "voice.wake_word": boolean;
  "voice.wake_phrase": string;
  /** the language the wake phrase is said in ("auto": Lao, Thai or English) */
  "voice.wake_language"?: "auto" | "lo" | "th" | "en";
  "voice.wake_sensitivity"?: "loose" | "normal" | "strict";
  /** the dedicated chat of the wake phrase ("" until first used) */
  "voice.wake_chat": string;
  "voices.take_min_s": 1 | 2 | 3;
  "voices.take_max_s": 10 | 15 | 20 | 30;
  "voices.read_chars_per_s": 6 | 8 | 10 | 12 | 15;
  "voices.asr_hint.lo": boolean;
  "voices.asr_hint.th": boolean;
  "voices.asr_hint.en": boolean;
  /** Voice Studio: the voice model that reads each language ("" = the current voice) */
  "voice.speaker.lo": string;
  "voice.speaker.th": string;
  "voice.speaker.en": string;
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

/** Wide windows: the chat list beside the page, shown (the default) or hidden (ui.chat_list). */
export function useChatList() {
  const saved = useSettings().data?.values?.["ui.chat_list"] ?? true;
  const local = useUi((s) => s.chatList);
  const { mutate } = useUpdateSettings();
  const set = (next: boolean) => {
    useUi.setState({ chatList: next });
    mutate({ "ui.chat_list": next });
  };
  return [local ?? saved, set] as const;
}

/** The chat settings panel: hidden (the default: the model chip opens it) or shown, saved as
 * setting ui.chat_panel. */
export function useChatPanel() {
  const saved = useSettings().data?.values?.["ui.chat_panel"] ?? false;
  const local = useUi((s) => s.chatPanel);
  const { mutate } = useUpdateSettings();
  const set = (next: boolean) => {
    useUi.setState({ chatPanel: next });
    mutate({ "ui.chat_panel": next });
  };
  return [local ?? saved, set] as const;
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<SettingsValues>) =>
      api<SettingsResponse>("/api/settings", { method: "PATCH", body: JSON.stringify(changes) }),
    // Show the new value at once (e.g. the mic mode must switch before the server answers),
    // and put the old values back if the server refuses the change.
    onMutate: (changes) => {
      const previous = qc.getQueryData<SettingsResponse>(["settings"]);
      if (previous) qc.setQueryData(["settings"], { ...previous, values: { ...previous.values, ...changes } });
      return { previous };
    },
    onError: (_e, _changes, ctx) => ctx?.previous && qc.setQueryData(["settings"], ctx.previous),
    onSuccess: (data) => qc.setQueryData(["settings"], data),
  });
}
