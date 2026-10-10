import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./client";

export type VoiceLang = "lo" | "th" | "en";
export type VoiceStatus = "draft" | "recording" | "ready" | "archived";

/** Own voice: a confirmation. Another person: their name, a date, and a note or a file. */
export interface ConsentDraft {
  kind: "own" | "other";
  speaker_name: string;
  confirmed: boolean;
  date: string | null;
  note: string;
}

export interface Voice {
  id: string;
  name: string;
  speaker_name: string;
  languages: VoiceLang[];
  consent: { kind?: "own" | "other"; speaker_name?: string; date?: string; note?: string; files?: string[]; confirmed_at?: string };
  consent_ok: boolean;
  status: VoiceStatus;
  folder: string;
  takes: { unreviewed: number; accepted: number; rejected: number };
  accepted_ms: number;
  sessions: number;
  created_at: string;
  updated_at: string;
}

const KEY = ["voices"];

export function useVoices() {
  return useQuery({ queryKey: KEY, queryFn: () => api<{ root: string; items: Voice[] }>("/api/voices") });
}

function useVoiceMutation<A>(fn: (arg: A) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }) });
}

export const useCreateVoice = () =>
  useVoiceMutation((body: { name: string; languages: VoiceLang[]; consent: ConsentDraft }) =>
    api<Voice>("/api/voices", { method: "POST", body: JSON.stringify(body) }),
  );

export const useUpdateVoice = () =>
  useVoiceMutation(({ id, ...body }: { id: string; name?: string; languages?: VoiceLang[]; status?: "draft" | "archived" }) =>
    api<Voice>(`/api/voices/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  );

export const useAddConsentFile = () =>
  useVoiceMutation(({ id, file }: { id: string; file: File }) =>
    api<Voice>(`/api/voices/${id}/consent-file?name=${encodeURIComponent(file.name)}`, {
      method: "POST",
      body: file,
      headers: { "Content-Type": "application/octet-stream" },
    }),
  );

export const voiceDeletePreview = (id: string) =>
  api<{ folder: string; files: { path: string; bytes: number }[]; bytes: number }>(`/api/voices/${id}/delete-preview`);

export const useDeleteVoice = () => useVoiceMutation((id: string) => api<{ deleted: string }>(`/api/voices/${id}`, { method: "DELETE" }));

// --- V3: sessions and takes --------------------------------------------------------------

export interface VoiceSession {
  id: string;
  started_at: string;
  device_label: string;
  sample_rate: number;
  channels: number;
  requested: Record<string, unknown>;
  applied: Record<string, unknown>;
  room_note: string;
  distance_note: string;
  notes: string;
  app_version: string;
  takes: number;
  speech_dbfs_mean: number | null;
  noise_dbfs_mean: number | null;
}

export interface SessionDifference {
  field: string;
  before: string[];
  now: string;
}

export interface TakeQuality {
  duration_s?: number;
  peak_dbfs?: number | null;
  speech_rms_dbfs?: number | null;
  noise_floor_dbfs?: number | null;
  leading_silence_s?: number;
  trailing_silence_s?: number;
  warnings?: string[];
  trim?: { start_ms: number; end_ms: number };
  /** what speech recognition heard: a hint only, never applied */
  asr_hint?: { text: string; model: string; language_setting: string; detected_language: string | null; device: string | null; at: string };
}

export interface VoiceTake {
  id: string;
  session_id: string | null;
  language: VoiceLang;
  text: string;
  audio_path: string;
  duration_ms: number;
  sample_rate: number;
  quality: TakeQuality;
  review_status: "unreviewed" | "accepted" | "rejected";
  created_at: string;
}

export function useVoiceSessions(id: string) {
  return useQuery({ queryKey: [...KEY, id, "sessions"], queryFn: () => api<{ items: VoiceSession[] }>(`/api/voices/${id}/sessions`) });
}

export function useVoiceTakes(id: string) {
  return useQuery({ queryKey: [...KEY, id, "takes"], queryFn: () => api<{ items: VoiceTake[] }>(`/api/voices/${id}/takes`) });
}

export const startVoiceSession = (
  id: string,
  body: {
    device_label: string;
    sample_rate: number;
    channels: number;
    requested: Record<string, unknown>;
    applied: Record<string, unknown>;
    room_note: string;
    distance_note: string;
    notes: string;
  },
) => api<VoiceSession & { differences: SessionDifference[] }>(`/api/voices/${id}/sessions`, { method: "POST", body: JSON.stringify(body) });

export const uploadTake = (id: string, sessionId: string, language: VoiceLang, text: string, wav: Blob) =>
  api<VoiceTake>(
    `/api/voices/${id}/takes?${new URLSearchParams({ session_id: sessionId, language, text })}`,
    { method: "POST", body: wav, headers: { "Content-Type": "audio/wav" } },
  );

export const takeAudioUrl = (voiceId: string, takeId: string) => `/api/voices/${voiceId}/takes/${takeId}/audio`;

export const useUpdateTake = (voiceId: string) =>
  useVoiceMutation(
    ({ id, ...body }: { id: string; review_status?: VoiceTake["review_status"]; text?: string; trim_start_ms?: number; trim_end_ms?: number }) =>
      api<VoiceTake>(`/api/voices/${voiceId}/takes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  );

export const useDeleteTake = (voiceId: string) =>
  useVoiceMutation((id: string) => api<{ deleted: string }>(`/api/voices/${voiceId}/takes/${id}`, { method: "DELETE" }));

export const takeToLab = (voiceId: string, takeId: string, name: string) =>
  api<{ wav: string; text: string }>(`/api/voices/${voiceId}/takes/${takeId}/to-lab`, { method: "POST", body: JSON.stringify({ name }) });

// --- V3: script bank -----------------------------------------------------------------------

export interface VoiceScript {
  /** the file name (safe, generated); `title` is what the user called it */
  name: string;
  title?: string;
  language: VoiceLang;
  source: "mine" | "other";
  approved: boolean;
  approved_by: string;
  approved_at: string | null;
  imported_at: string;
  stats: {
    sentences: number;
    characters: number;
    distinct_characters: number;
    reading_seconds: number | null;
    chars_per_second: number;
    tone_marks: Record<string, number>;
  };
}

export interface ScriptDetail extends Omit<VoiceScript, "stats"> {
  sentences: { index: number; text: string; takes: number; accepted: number }[];
}

export function useVoiceScripts(id: string) {
  return useQuery({ queryKey: [...KEY, id, "scripts"], queryFn: () => api<{ items: VoiceScript[] }>(`/api/voices/${id}/scripts`) });
}

export function useScriptDetail(id: string, name: string | null) {
  return useQuery({
    queryKey: [...KEY, id, "script", name],
    queryFn: () => api<ScriptDetail>(`/api/voices/${id}/scripts/${encodeURIComponent(name ?? "")}`),
    enabled: !!name,
  });
}

export const useAddScript = (id: string) =>
  useVoiceMutation(
    ({ title, language, text, writtenByMe, reviewer }: { title: string; language: VoiceLang; text: string; writtenByMe: boolean; reviewer: string }) =>
      api<{ items: VoiceScript[] }>(
        `/api/voices/${id}/scripts?${new URLSearchParams({ title, language, written_by_me: String(writtenByMe), reviewer })}`,
        { method: "POST", body: text, headers: { "Content-Type": "text/plain; charset=utf-8" } },
      ),
  );

export const useApproveScript = (id: string) =>
  useVoiceMutation(({ name, reviewer }: { name: string; reviewer: string }) =>
    api<{ items: VoiceScript[] }>(`/api/voices/${id}/scripts/${encodeURIComponent(name)}/approve`, {
      method: "POST",
      body: JSON.stringify({ reviewer }),
    }),
  );

export const useDeleteScript = (id: string) =>
  useVoiceMutation((name: string) => api<{ items: VoiceScript[] }>(`/api/voices/${id}/scripts/${encodeURIComponent(name)}`, { method: "DELETE" }));

export const useAsrHint = (voiceId: string) =>
  useVoiceMutation((takeId: string) => api<VoiceTake>(`/api/voices/${voiceId}/takes/${takeId}/asr-hint`, { method: "POST" }));
