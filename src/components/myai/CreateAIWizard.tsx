import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type CatalogModel, catalogKey, useCatalogDownload, useRecommended } from "@/api/catalog";
import { useModels, useProviders } from "@/api/chats";
import { api, errorMessage } from "@/api/client";
import type { EvalItem, EvalSet, EvalSetSummary } from "@/api/evals";
import { useSystem } from "@/api/system";
import { BLANK_DRAFT, type Purpose, type TemplateDraft, useCreateChatFromTemplate, useSaveTemplate } from "@/api/templates";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { useUi } from "@/stores/ui";

const PURPOSES: Purpose[] = ["chat", "translator", "coding", "documents", "custom"];
// Which catalog tags suit each purpose (best first).
const WANTED: Record<Purpose, string[]> = {
  chat: ["multilingual"],
  translator: ["th", "sea", "multilingual"],
  coding: ["tools"],
  documents: ["multilingual"],
  custom: [],
};
// Starter evaluation items (by tag) that fit each purpose, for the optional test set.
const EVAL_TAGS: Record<Purpose, string[]> = {
  chat: ["facts", "writing"],
  translator: ["translation"],
  coding: ["code", "math"],
  documents: ["facts"],
  custom: [],
};

function recommend(models: CatalogModel[], purpose: Purpose, vram: number | null): CatalogModel[] {
  const wanted = WANTED[purpose];
  const score = (m: CatalogModel) =>
    (m.installed ? 100 : 0) + wanted.reduce((s, tag, i) => s + (m.tags.includes(tag) ? 10 - i : 0), 0) - (vram && m.size > vram * 0.9 ? 50 : 0);
  return models
    .filter((m) => m.kind === "chat")
    .sort((a, b) => score(b) - score(a))
    .slice(0, 4);
}

/** "Create AI": purpose → model → name. It builds an assistant from parts that already exist
 * (system prompt, model, documents, memory, Agent, translation); nothing is trained. */
export function CreateAIWizard({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [purpose, setPurpose] = useState<Purpose>("chat");
  const [draft, setDraft] = useState<TemplateDraft>(BLANK_DRAFT);
  const [withTests, setWithTests] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const save = useSaveTemplate();
  const createChat = useCreateChatFromTemplate();
  const selectChat = useUi((s) => s.selectChat);

  const choosePurpose = (p: Purpose) => {
    setPurpose(p);
    setDraft({
      ...BLANK_DRAFT,
      purpose: p,
      name: p === "custom" ? "" : t(`myai.purposes.${p}.name`),
      system_prompt: p === "custom" ? "" : t(`myai.purposes.${p}.prompt`),
      use_knowledge: p === "documents",
      tags: [t(`myai.purposes.${p}.title`)],
    });
  };

  const finish = async () => {
    setError(null);
    try {
      const tpl = await save.mutateAsync({ draft });
      if (withTests && EVAL_TAGS[purpose].length) await makeTestSet(draft.name, EVAL_TAGS[purpose]);
      const chat = await createChat.mutateAsync(tpl.id);
      selectChat(chat.id);
      onDone();
    } catch (e) {
      setError(errorMessage(t, e));
    }
  };

  return (
    <Card className="grid gap-3 text-[12.5px]" role="region" aria-label={t("myai.create")}>
      <CardTitle>{t("myai.wizardTitle", { step, total: 3 })}</CardTitle>
      {step === 1 && (
        <div className="grid gap-2">
          <p className="text-mute">{t("myai.step1")}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PURPOSES.map((p) => (
              <label key={p} className={`flex cursor-pointer items-start gap-2 rounded-md border p-2.5 ${purpose === p ? "border-acc" : "border-line"}`}>
                <input type="radio" name="purpose" className="mt-0.5" checked={purpose === p} onChange={() => choosePurpose(p)} />
                <span>
                  <span className="block font-semibold">{t(`myai.purposes.${p}.title`)}</span>
                  <span className="block text-mute">{t(`myai.purposes.${p}.hint`)}</span>
                </span>
              </label>
            ))}
          </div>
          <p className="text-mute">{t("myai.noTraining")}</p>
        </div>
      )}
      {step === 2 && <ModelStep purpose={purpose} draft={draft} setDraft={setDraft} />}
      {step === 3 && (
        <div className="grid gap-2">
          <label className="grid gap-1">
            {t("templates.name")}
            <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          <label className="grid gap-1">
            {t("panel.systemPrompt")}
            <Textarea className="h-28 resize-y" value={draft.system_prompt} onChange={(e) => setDraft({ ...draft, system_prompt: e.target.value })} />
          </label>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={draft.use_knowledge} onChange={(e) => setDraft({ ...draft, use_knowledge: e.target.checked })} />
              {t("knowledge.useInChat")}
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={draft.use_memory} onChange={(e) => setDraft({ ...draft, use_memory: e.target.checked })} />
              {t("memory.useInChat")}
            </label>
            {purpose === "coding" && (
              <label className="flex items-center gap-1.5" title={t("myai.agentHint")}>
                <input type="checkbox" checked={draft.agent_mode} onChange={(e) => setDraft({ ...draft, agent_mode: e.target.checked })} />
                {t("agent.useInChat")}
              </label>
            )}
            {EVAL_TAGS[purpose].length > 0 && (
              <label className="flex items-center gap-1.5">
                <input type="checkbox" checked={withTests} onChange={(e) => setWithTests(e.target.checked)} />
                {t("myai.withTests")}
              </label>
            )}
          </div>
          {purpose === "documents" && <p className="text-mute">{t("myai.documentsHint")}</p>}
          {purpose === "coding" && <p className="text-mute">{t("myai.agentHint")}</p>}
        </div>
      )}
      {error && <p role="alert" className="text-rec wrap-anywhere">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {step > 1 && <Button onClick={() => setStep(step - 1)}>{t("myai.back")}</Button>}
        {step < 3 ? (
          <Button variant="primary" disabled={step === 1 && !draft.purpose} onClick={() => setStep(step + 1)}>
            {t("myai.next")}
          </Button>
        ) : (
          <Button variant="primary" disabled={!draft.name.trim() || save.isPending || createChat.isPending} onClick={() => void finish()}>
            {t("myai.createAndOpen")}
          </Button>
        )}
        <Button onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </Card>
  );
}

function ModelStep({ purpose, draft, setDraft }: { purpose: Purpose; draft: TemplateDraft; setDraft: (d: TemplateDraft) => void }) {
  const { t, i18n } = useTranslation();
  const providers = useProviders();
  const provider = (draft.provider ?? providers.data?.find((p) => p.reachable)?.name ?? "ollama") as ProviderName;
  const installed = useModels(provider);
  const catalog = useRecommended(provider);
  const download = useCatalogDownload();
  const gpu = useSystem().data?.gpu;
  const vram = gpu?.status === "ok" ? gpu.vram_total_bytes : null;
  const picks = recommend(catalog.data?.models ?? [], purpose, vram);
  const names = installed.data?.map((m) => m.name) ?? [];
  const gb = (b: number) => new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(b / 1024 ** 3);

  return (
    <div className="grid gap-2">
      <p className="text-mute">{t("myai.step2")}</p>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1">
          {t("panel.provider")}
          <Select value={provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as ProviderName, model: null })}>
            {(providers.data ?? []).map((p) => (
              <option key={p.name} value={p.name}>
                {t(`providers.${p.name}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid min-w-60 flex-1 gap-1">
          {t("panel.model")}
          <Select value={draft.model ?? ""} onChange={(e) => setDraft({ ...draft, provider, model: e.target.value || null })}>
            <option value="">{t("templates.keepChatModel")}</option>
            {names.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {installed.isError && <p className="text-rec">{errorMessage(t, installed.error)}</p>}
      {picks.length > 0 && (
        <div className="grid gap-1.5">
          <span className="font-semibold">{t("myai.recommended")}</span>
          {picks.map((m) => (
            <div key={catalogKey(m)} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2 py-1.5">
              <span className="font-semibold">{m.name}</span>
              <span className="text-mute">{t("models.gb", { value: gb(m.size) })}</span>
              {m.tags.map((tag) => (
                <Pill key={tag}>{t(`catalog.tags.${tag}`)}</Pill>
              ))}
              <span className="flex-1" />
              {m.installed ? (
                <Pill tone="ok">{t("catalog.installed")}</Pill>
              ) : (
                <Button
                  size="sm"
                  disabled={download.isPending}
                  onClick={() => download.mutate(m.model ? { provider, model: m.model } : { provider, repo: m.repo })}
                >
                  {t("models.downloadButton")}
                </Button>
              )}
            </div>
          ))}
          {download.isSuccess && <span className="text-ok">{t("myai.downloadStarted")}</span>}
          {download.isError && <span className="text-rec">{errorMessage(t, download.error)}</span>}
        </div>
      )}
      {purpose === "documents" && <p className="text-mute">{t("myai.embeddingReminder")}</p>}
    </div>
  );
}

/** A small evaluation set for the new AI, from the starter items that fit its purpose. */
async function makeTestSet(name: string, tags: string[]) {
  const sets = await api<EvalSetSummary[]>("/api/evals/sets");
  const starter = sets[0];
  if (!starter) return;
  const full = await api<EvalSet>(`/api/evals/sets/${starter.id}`);
  const items: EvalItem[] = full.items
    .filter((i) => i.tags.some((tag) => tags.includes(tag)))
    .map((i) => ({ prompt: i.prompt, reference: i.reference, checks: i.checks, language: i.language, tags: i.tags }));
  if (!items.length) return;
  await api("/api/evals/sets", { method: "POST", body: JSON.stringify({ name, items }) });
}
