import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { api } from "./client";
import type { FilePayload } from "./io";
import type { ChatDetail, ChatParams, ProviderName } from "./types";

export interface PromptTemplate {
  id: string;
  name: string;
  system_prompt: string;
  provider: ProviderName | null;
  model: string | null;
  params: ChatParams;
  tags: string[];
  /** My AI: what chats started from it use. */
  use_knowledge: boolean;
  use_memory: boolean;
  agent_mode: boolean;
  pivot_lang: "" | "en" | "th";
  purpose: "" | Purpose;
  created_at: string;
  updated_at: string;
}

export type Purpose = "chat" | "translator" | "coding" | "documents" | "custom";

export type TemplateDraft = Pick<
  PromptTemplate,
  "name" | "system_prompt" | "provider" | "model" | "params" | "tags" | "use_knowledge" | "use_memory" | "agent_mode" | "pivot_lang" | "purpose"
>;

export const BLANK_DRAFT: TemplateDraft = {
  name: "",
  system_prompt: "",
  provider: null,
  model: null,
  params: {},
  tags: [],
  use_knowledge: false,
  use_memory: true,
  agent_mode: false,
  pivot_lang: "",
  purpose: "",
};

const STARTERS = ["translator", "reviewer", "summarizer", "laoWriter"] as const;

/** Starter templates in the current UI language; written once, then they are the user's own. */
export function starterTemplates(t: TFunction): TemplateDraft[] {
  return STARTERS.map((key) => ({
    ...BLANK_DRAFT,
    name: t(`templates.starters.${key}.name`),
    system_prompt: t(`templates.starters.${key}.prompt`),
    tags: [t("templates.starterTag")],
    purpose: key === "translator" ? "translator" : key === "reviewer" ? "coding" : "chat",
  }));
}

/** The library; the first time it is opened, the starters are added. */
export function useTemplates() {
  const { t } = useTranslation();
  return useQuery({
    queryKey: ["templates"],
    queryFn: async () => {
      const r = await api<{ items: PromptTemplate[]; seeded: boolean }>("/api/templates");
      if (r.seeded) return r.items;
      await api("/api/templates/seed", { method: "POST", body: JSON.stringify({ items: starterTemplates(t) }) });
      return (await api<{ items: PromptTemplate[] }>("/api/templates")).items;
    },
  });
}

function useRefresh() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: ["templates"] });
}

export function useSaveTemplate() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, draft }: { id?: string; draft: TemplateDraft }) =>
      api<PromptTemplate>(id ? `/api/templates/${id}` : "/api/templates", {
        method: id ? "PUT" : "POST",
        body: JSON.stringify(draft),
      }),
    onSuccess: refresh,
  });
}

export function useDeleteTemplate() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api(`/api/templates/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  });
}

export const exportTemplates = () => api<FilePayload>("/api/templates/export");

export function useImportTemplates() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (text: string) => api<{ imported: number; skipped: number }>("/api/templates/import", { method: "POST", body: text }),
    onSuccess: refresh,
  });
}

export function useCreateChatFromTemplate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (templateId: string) =>
      api<ChatDetail>("/api/chats", { method: "POST", body: JSON.stringify({ template_id: templateId }) }),
    onSuccess: (chat) => {
      qc.setQueryData(["chat", chat.id], chat);
      void qc.invalidateQueries({ queryKey: ["chats"] });
    },
  });
}
