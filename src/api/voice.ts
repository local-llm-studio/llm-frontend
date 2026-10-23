import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./client";

export type ModelKind = "whisper" | "tts";

export interface DownloadState {
  kind: ModelKind;
  size: string | null;
  state: "missing" | "running" | "done" | "error";
  total_bytes: number | null;
  done_bytes: number;
  error_code: string | null;
}

export interface VoiceStatus {
  whisper: {
    installed: boolean;
    size: string;
    downloaded: boolean;
    loaded: boolean;
    device: "cuda" | "cpu" | null;
    fallback_reason: string | null;
    vram_used_mb: number | null;
  };
  tts: { installed: boolean; downloaded: boolean; loaded: boolean; device: "cpu" | null };
  downloads: { whisper: DownloadState; tts: DownloadState };
}

export function useVoiceStatus() {
  return useQuery({
    queryKey: ["voice"],
    queryFn: () => api<VoiceStatus>("/api/voice/status"),
    // Poll faster while a download runs, so the progress bar moves.
    refetchInterval: (q) => {
      const d = q.state.data?.downloads;
      return d && (d.whisper.state === "running" || d.tts.state === "running") ? 1000 : 10_000;
    },
  });
}

export function useStartDownload() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { kind: ModelKind; size?: string }) =>
      api<DownloadState>("/api/voice/download", { method: "POST", body: JSON.stringify(body) }),
    onSettled: () => void qc.invalidateQueries({ queryKey: ["voice"] }),
  });
}

async function rawPost(path: string, body: BodyInit, contentType: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", body, headers: { "Content-Type": contentType } });
  } catch {
    throw new ApiError("NETWORK");
  }
  if (!res.ok) {
    const err = (await res.json().catch(() => null))?.error;
    throw new ApiError(err?.code ?? "UNKNOWN", err?.params ?? { code: res.status }, res.status);
  }
  return res;
}

/** `wake`: listening for the wake phrase (a fast model of its own on the PC). */
export async function transcribe(audio: Blob, lang: string, wake = false): Promise<{ text: string; language: string; device: string }> {
  const purpose = wake ? "&purpose=wake" : "";
  const res = await rawPost(`/api/voice/transcribe?lang=${encodeURIComponent(lang)}${purpose}`, audio, audio.type || "application/octet-stream");
  return res.json();
}

/** Lao speech, and why the chosen voice was not used when the default one read it instead. */
export async function laoSpeech(text: string): Promise<{ wav: Blob; fallback: string | null }> {
  const res = await rawPost("/api/voice/tts", JSON.stringify({ text, lang: "lo" }), "application/json");
  const fallback = res.headers.get("X-Voice-Fallback") ? res.headers.get("X-Voice-Fallback-Kind") || "other" : null;
  return { wav: await res.blob(), fallback };
}

/** Thai or English in the voice chosen in Settings (Voice Studio); null when none is chosen or
 * it cannot be used now (also when the app cannot be reached), and the browser speaks instead. */
export async function voiceSpeech(text: string, lang: "th" | "en"): Promise<Blob | null> {
  try {
    const res = await rawPost("/api/voice/tts", JSON.stringify({ text, lang }), "application/json");
    return await res.blob();
  } catch {
    return null;
  }
}
