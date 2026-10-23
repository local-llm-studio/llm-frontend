import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./client";

export interface BackupManifest {
  format: string;
  app_version: string;
  revision: string | null;
  created_at: string;
  reason?: string;
  counts: Record<string, number>;
  includes: string[];
  current_app_version?: string;
  /** Phase 17: the My AI folders in the backup */
  myai?: { id: string; name: string; folder: string; dir: string; models: boolean }[];
}

/** What a restore did (Phase 17: where each AI folder went, paths that do not exist here). */
export interface RestoreResult {
  restored: BackupManifest;
  before: BackupInfo;
  replaced: string[];
  ais?: { id: string; name: string; from: string; to: string; moved_aside: string | null }[];
  missing_paths?: { key: string; path: string }[];
}

export interface BackupInfo {
  name: string;
  path: string;
  size_bytes: number;
  manifest: BackupManifest;
}

export function useBackups() {
  return useQuery({ queryKey: ["backups"], queryFn: () => api<{ folder: string; backups: BackupInfo[] }>("/api/backup") });
}

export function useCreateBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<BackupInfo>("/api/backup", { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["backups"] }),
  });
}

/** A backup zip chosen in the browser, sent as the raw body. It is only checked, not restored. */
export async function uploadBackup(file: File): Promise<{ name: string; manifest: BackupManifest }> {
  const res = await fetch("/api/backup/upload", { method: "POST", body: file }).catch(() => {
    throw new ApiError("NETWORK");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: res.status }, res.status);
  return data;
}

export const checkBackup = (name: string) =>
  api<{ name: string; manifest: BackupManifest }>(`/api/backup/check/${encodeURIComponent(name)}`);

export const restoreBackup = (name: string) =>
  api<RestoreResult>("/api/backup/restore", {
    method: "POST",
    body: JSON.stringify({ name }),
  });

export const backupFileUrl = (name: string) => `/api/backup/file/${encodeURIComponent(name)}`;
