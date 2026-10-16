import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, api } from "./client";

/** Phase 13: a skill (instructions the model follows when a message fits them). */
export interface Skill {
  id: string;
  name: string;
  description: string;
  body: string;
  enabled: boolean;
  source: "catalog" | "user" | "import" | "plugin";
  plugin: { id: string; name: string; enabled: boolean } | null;
  updated_at: string;
}

export interface CatalogSkill {
  name: string;
  description: string;
  body: string;
  category: "writing" | "work" | "code" | "language" | "data";
  installed: boolean;
}

export interface SkillPreview {
  name: string;
  description: string;
  body: string;
  /** a skill with this name is installed already */
  exists: boolean;
}

export interface SkillImport {
  skills: SkillPreview[];
  /** files left out (scripts, pictures, anything that is not text) */
  ignored: string[];
}

export interface Plugin {
  id: string;
  slug: string;
  name: string;
  description: string;
  version: string;
  source: "catalog" | "import";
  requires: string[];
  enabled: boolean;
  skills: { id: string; name: string; description: string; enabled: boolean }[];
  prompts: { id: string; title: string }[];
  created_at: string;
}

export interface CatalogPlugin {
  slug: string;
  name: string;
  description: string;
  skills: { name: string; description: string }[];
  prompts: string[];
  requires: string[];
  color: string;
  featured: boolean;
  installed: boolean;
}

export interface PluginImport {
  name: string;
  description: string;
  version: string;
  skills: SkillPreview[];
  prompts: { title: string; text: string }[];
  ignored: string[];
  exists: boolean;
}

export const SKILL_ACCEPT = ".md,.zip";

export function useSkills(enabled = true) {
  return useQuery({ queryKey: ["skills"], queryFn: () => api<Skill[]>("/api/skills"), enabled });
}

export function useSkillCatalog() {
  return useQuery({ queryKey: ["skills", "catalog"], queryFn: () => api<CatalogSkill[]>("/api/skills/catalog") });
}

export function usePlugins() {
  return useQuery({ queryKey: ["plugins"], queryFn: () => api<Plugin[]>("/api/plugins") });
}

export function usePluginCatalog() {
  return useQuery({ queryKey: ["plugins", "catalog"], queryFn: () => api<CatalogPlugin[]>("/api/plugins/catalog") });
}

/** Sends the file as the raw body (like attachments); `dryRun` only reads it. */
async function upload<T>(path: string, file: File, dryRun: boolean): Promise<T> {
  const url = `${path}?filename=${encodeURIComponent(file.name)}${dryRun ? "&dry_run=true" : ""}`;
  const res = await fetch(url, { method: "POST", body: file }).catch(() => {
    throw new ApiError("NETWORK");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: res.status }, res.status);
  return data as T;
}

export const previewSkills = (file: File) => upload<SkillImport>("/api/skills/import", file, true);
export const previewPlugin = (file: File) => upload<PluginImport>("/api/plugins/import", file, true);

export function useSkillActions() {
  const qc = useQueryClient();
  // skills, the catalog's "installed" marks, plugins and their prompts all change together
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["skills"] });
    void qc.invalidateQueries({ queryKey: ["plugins"] });
    void qc.invalidateQueries({ queryKey: ["prompts"] });
  };
  return {
    addFromCatalog: useMutation({
      mutationFn: (name: string) => api<Skill>(`/api/skills/catalog/${name}`, { method: "POST" }),
      onSuccess: refresh,
    }),
    save: useMutation({
      mutationFn: ({ id, ...body }: { id?: string; name: string; description: string; body: string }) =>
        api<Skill>(id ? `/api/skills/${id}` : "/api/skills", { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
      onSuccess: refresh,
    }),
    toggle: useMutation({
      mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
        api<Skill>(`/api/skills/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
      onSuccess: refresh,
    }),
    remove: useMutation({
      mutationFn: (id: string) => api<{ deleted: string }>(`/api/skills/${id}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
    importFile: useMutation({
      mutationFn: (file: File) => upload<SkillImport & { added: string[] }>("/api/skills/import", file, false),
      onSuccess: refresh,
    }),
    addPlugin: useMutation({
      mutationFn: (slug: string) => api<Plugin>(`/api/plugins/catalog/${slug}`, { method: "POST" }),
      onSuccess: refresh,
    }),
    importPlugin: useMutation({
      mutationFn: (file: File) => upload<Plugin>("/api/plugins/import", file, false),
      onSuccess: refresh,
    }),
    togglePlugin: useMutation({
      mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
        api<Plugin>(`/api/plugins/${id}`, { method: "PATCH", body: JSON.stringify({ enabled }) }),
      onSuccess: refresh,
    }),
    removePlugin: useMutation({
      mutationFn: (id: string) => api<{ deleted: string }>(`/api/plugins/${id}`, { method: "DELETE" }),
      onSuccess: refresh,
    }),
  };
}

/** Skills the chat can use: on, and their plugin (if any) on. */
export const usableSkills = (skills: Skill[]) => skills.filter((s) => s.enabled && (!s.plugin || s.plugin.enabled));
