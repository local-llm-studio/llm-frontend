import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./client";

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
  icon: string; // an emoji; "" = the name's first letter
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
  useVoiceMutation(({ id, ...body }: { id: string; name?: string; icon?: string; languages?: VoiceLang[]; status?: "draft" | "archived" }) =>
    api<Voice>(`/api/voices/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  );

export const useRemoveConsentFile = () =>
  useVoiceMutation(({ id, name }: { id: string; name: string }) =>
    api<Voice>(`/api/voices/${id}/consent-file/${encodeURIComponent(name)}`, { method: "DELETE" }),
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

/** A recording made outside the app (any common audio file): converted and checked on this PC. */
export const importTake = (id: string, language: VoiceLang, text: string, file: File) =>
  api<VoiceTake>(`/api/voices/${id}/takes/import?${new URLSearchParams({ language, text })}`, {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type || "application/octet-stream" },
  });

export const takeAudioUrl = (voiceId: string, takeId: string) => `/api/voices/${voiceId}/takes/${takeId}/audio`;

export const useUpdateTake = (voiceId: string) =>
  useVoiceMutation(
    ({ id, ...body }: { id: string; review_status?: VoiceTake["review_status"]; text?: string; trim_start_ms?: number; trim_end_ms?: number }) =>
      api<VoiceTake>(`/api/voices/${voiceId}/takes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  );

export const useDeleteTake = (voiceId: string) =>
  useVoiceMutation((id: string) => api<{ deleted: string }>(`/api/voices/${voiceId}/takes/${id}`, { method: "DELETE" }));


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

// --- V5-V7: voice models, listening sessions --------------------------------------------------

export type VoiceEngine = "omnivoice" | "sebridge";

export interface EngineStatus {
  installed: boolean;
  parts: Record<string, boolean>;
  loaded: boolean;
  license_note: string;
  ref_min_s: number | null;
  ref_max_s: number | null;
}

export interface VoiceModelInfo {
  id: string;
  voice_id: string;
  engine: VoiceEngine;
  kind: "reference" | "finetuned";
  artifact_path: string;
  sha256: string;
  license_note: string;
  measured: { reference_seconds?: number; take_id?: string; language?: VoiceLang; warnings?: string[] };
  approved: boolean;
  created_at: string;
}

export interface EvalSummaryEngine {
  ratings: number;
  items_rated: number;
  raters: string[];
  scores: Record<string, { mean: number | null; n: number }>;
  with_dropped_or_added_words: number;
  with_tone_errors: number;
}

export interface VoiceEvalInfo {
  id: string;
  model_id: string | null;
  status: "open" | "finished" | "approved" | "rejected";
  seed: number;
  script: string;
  items: { item: string; text: string; label?: "voice" | "current" }[];
  raters: string[];
  summary: {
    items_in_session: number;
    raters: string[];
    engines: Record<string, EvalSummaryEngine>;
    agreement: Record<string, { exact_percent: number | null; pairs: number }>;
    note: string;
  } | null;
  created_at: string;
}

export interface RatingDraft {
  item: string;
  intelligibility?: number | null;
  naturalness?: number | null;
  similarity?: number | null;
  pronunciation?: number | null;
  dropped_or_added?: string;
  tone_errors?: string;
  notes?: string;
}

export function useVoiceEngines() {
  return useQuery({ queryKey: [...KEY, "engines"], queryFn: () => api<Record<VoiceEngine, EngineStatus>>("/api/voices/engines") });
}

export function useVoiceModels(id: string) {
  return useQuery({ queryKey: [...KEY, id, "models"], queryFn: () => api<{ items: VoiceModelInfo[] }>(`/api/voices/${id}/models`) });
}

export const useCreateVoiceModel = (id: string) =>
  useVoiceMutation((body: { engine: VoiceEngine; take_id: string }) =>
    api<VoiceModelInfo>(`/api/voices/${id}/models`, { method: "POST", body: JSON.stringify(body) }),
  );

export const useDeleteVoiceModel = (id: string) =>
  useVoiceMutation((modelId: string) => api<{ deleted: string }>(`/api/voices/${id}/models/${modelId}`, { method: "DELETE" }));

export const modelReferenceUrl = (voiceId: string, modelId: string) => `/api/voices/${voiceId}/models/${modelId}/reference`;

/** Speak a sentence in this voice; returns a WAV blob (a failed engine throws its error). */
export async function tryVoiceModel(voiceId: string, modelId: string, text: string): Promise<Blob> {
  const res = await fetch(`/api/voices/${voiceId}/models/${modelId}/try`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.error?.code ?? "UNKNOWN", body?.error?.params ?? {}, res.status);
  }
  return res.blob();
}

export function useVoiceEvals(id: string) {
  return useQuery({ queryKey: [...KEY, id, "evals"], queryFn: () => api<{ items: VoiceEvalInfo[] }>(`/api/voices/${id}/evals`) });
}

export const useCreateVoiceEval = (id: string) =>
  useVoiceMutation((body: { model_id: string; script: string; count: number }) =>
    api<VoiceEvalInfo>(`/api/voices/${id}/evals`, { method: "POST", body: JSON.stringify(body) }),
  );

export const evalAudioUrl = (voiceId: string, evalId: string, item: string) => `/api/voices/${voiceId}/evals/${evalId}/items/${item}/audio`;

export const useSaveRatings = (id: string) =>
  useVoiceMutation(({ evalId, rater, ratings }: { evalId: string; rater: string; ratings: RatingDraft[] }) =>
    api<VoiceEvalInfo>(`/api/voices/${id}/evals/${evalId}/ratings`, { method: "POST", body: JSON.stringify({ rater, ratings }) }),
  );

export const useFinishEval = (id: string) =>
  useVoiceMutation((evalId: string) => api<VoiceEvalInfo>(`/api/voices/${id}/evals/${evalId}/finish`, { method: "POST" }));

export const useDecideEval = (id: string) =>
  useVoiceMutation(({ evalId, approve }: { evalId: string; approve: boolean }) =>
    api<VoiceEvalInfo>(`/api/voices/${id}/evals/${evalId}/decide`, { method: "POST", body: JSON.stringify({ approve }) }),
  );

export interface Speaker {
  model_id: string;
  voice_id: string;
  voice_name: string;
  engine: VoiceEngine;
  language: VoiceLang;
}

/** Voices the app may read with: ready (an approved listening session), consent recorded. */
export function useSpeakers() {
  return useQuery({ queryKey: [...KEY, "speakers"], queryFn: () => api<{ items: Speaker[] }>("/api/voices/speakers") });
}

/** A speech model's character error rate on this voice's accepted takes. */
export interface CerRun {
  id: string;
  voice_id: string;
  model: string;
  language: string;
  status: "running" | "done" | "failed" | "cancelled";
  cer: number | null;
  takes: number;
  seconds: number | null;
  device: string | null;
  error: string | null;
  results: { take_id: string; text: string; heard: string; cer: number; seconds: number }[];
  created_at: string;
}

export function useCerRuns(id: string) {
  return useQuery({
    queryKey: [...KEY, id, "cer"],
    queryFn: () => api<{ takes: number; runs: CerRun[]; progress: { done: number; total: number } | null }>(`/api/voices/${id}/cer`),
    refetchInterval: (q) => (q.state.data?.runs?.some((r) => r.status === "running") ? 1500 : false),
  });
}

export function useCerActions(id: string) {
  const qc = useQueryClient();
  const refresh = () => void qc.invalidateQueries({ queryKey: [...KEY, id, "cer"] });
  return {
    start: useMutation({
      mutationFn: (body: { model: string; language: string }) => api<CerRun>(`/api/voices/${id}/cer`, { method: "POST", body: JSON.stringify(body) }),
      onSuccess: refresh,
    }),
    cancel: useMutation({ mutationFn: () => api("/api/voices/cer/cancel", { method: "POST" }), onSuccess: refresh }),
    remove: useMutation({ mutationFn: (runId: string) => api(`/api/voices/cer/${runId}`, { method: "DELETE" }), onSuccess: refresh }),
  };
}
