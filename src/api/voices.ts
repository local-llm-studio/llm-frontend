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
