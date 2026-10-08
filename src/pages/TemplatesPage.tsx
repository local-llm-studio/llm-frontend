import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useProviders } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import {
  BLANK_DRAFT,
  exportTemplates,
  type PromptTemplate,
  type TemplateDraft,
  useCreateChatFromTemplate,
  useDeleteTemplate,
  useImportTemplates,
  useSaveTemplate,
  useTemplates,
} from "@/api/templates";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { CreateAIWizard } from "@/components/myai/CreateAIWizard";
import { useUi } from "@/stores/ui";

const EMPTY: TemplateDraft = BLANK_DRAFT;

/** Prompt library: reusable system prompts, optionally with a provider, model and temperature. */
export function TemplatesPage() {
  const { t } = useTranslation();
  const templates = useTemplates();
  const importer = useImportTemplates();
  const fileInput = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<{ id?: string; draft: TemplateDraft } | null>(null);
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const q = query.trim().toLowerCase();
  const items = (templates.data ?? []).filter(
    (x) => !q || x.name.toLowerCase().includes(q) || x.tags.some((tag) => tag.toLowerCase().includes(q)),
  );

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("templates.title")}</h2>
        <Button variant="primary" onClick={() => (setCreating(true), setEditing(null))}>
          {t("myai.create")}
        </Button>
        <Button onClick={() => (setEditing({ draft: EMPTY }), setCreating(false))}>{t("templates.new")}</Button>
        <Button onClick={() => fileInput.current?.click()}>{t("templates.import")}</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label={t("templates.import")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file)
              return;
            void file.text().then((text) =>
              importer.mutate(text, {
                onSuccess: (r) => setNotice(t("templates.imported", { imported: r.imported, skipped: r.skipped })),
                onError: (err) => setNotice(errorMessage(t, err)),
              }),
            );
          }}
        />
        <Button
          disabled={!templates.data?.length}
          onClick={() => void exportTemplates().then(saveFile, (e) => setNotice(errorMessage(t, e)))}
        >
          {t("templates.export")}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] gap-3">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("templates.intro")}</p>
          {notice && (
            <p role="status" className="text-[12.5px] wrap-anywhere">
              {notice}
            </p>
          )}
          {templates.isError && <p className="text-rec">{errorMessage(t, templates.error)}</p>}
          {creating && <CreateAIWizard onDone={() => setCreating(false)} />}
          {editing && (
            <TemplateEditor
              key={editing.id ?? "new"}
              id={editing.id}
              initial={editing.draft}
              onDone={() => setEditing(null)}
            />
          )}
          <Input
            type="search"
            className="max-w-sm"
            aria-label={t("templates.search")}
            placeholder={t("templates.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {templates.isSuccess && items.length === 0 && <p className="text-mute">{t("templates.empty")}</p>}
          <ul className="grid gap-2">
            {items.map((x) => (
              <TemplateRow key={x.id} template={x} onEdit={() => setEditing({ id: x.id, draft: x })} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function TemplateRow({ template: x, onEdit }: { template: PromptTemplate; onEdit: () => void }) {
  const { t } = useTranslation();
  const del = useDeleteTemplate();
  const create = useCreateChatFromTemplate();
  const selectChat = useUi((s) => s.selectChat);
  const [confirm, setConfirm] = useState(false);
  return (
    <li>
      <Card className="grid gap-1.5 text-[12.5px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold">{x.name}</span>
          {x.tags.map((tag) => (
            <Pill key={tag}>{tag}</Pill>
          ))}
          {x.model && <Pill className="max-w-60 truncate">{x.model}</Pill>}
          {x.use_knowledge && <Pill tone="ok">{t("knowledge.useInChat")}</Pill>}
          {x.agent_mode && <Pill tone="warn">{t("agent.useInChat")}</Pill>}
          {x.pivot_lang && <Pill>{t("pivot.via", { lang: t(`languages.${x.pivot_lang}`) })}</Pill>}
          <span className="flex-1" />
          <Button size="sm" variant="primary" disabled={create.isPending} onClick={() => create.mutate(x.id, { onSuccess: (c) => selectChat(c.id) })}>
            {t("templates.useInNewChat")}
          </Button>
          <Button size="sm" onClick={onEdit}>
            {t("templates.edit")}
          </Button>
          {confirm ? (
            <>
              <Button size="sm" variant="danger" onClick={() => del.mutate(x.id)}>
                {t("templates.deleteYes")}
              </Button>
              <Button size="sm" onClick={() => setConfirm(false)}>
                {t("common.cancel")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
              {t("templates.delete")}
            </Button>
          )}
        </div>
        <p className="line-clamp-3 whitespace-pre-wrap text-mute wrap-anywhere">{x.system_prompt}</p>
      </Card>
    </li>
  );
}

export function TemplateEditor({ id, initial, onDone }: { id?: string; initial: TemplateDraft; onDone: () => void }) {
  const { t } = useTranslation();
  const save = useSaveTemplate();
  const providers = useProviders();
  const [d, setD] = useState<TemplateDraft>(initial);
  const [tags, setTags] = useState(initial.tags.join(", "));
  const temperature = d.params.temperature;
  const submit = () =>
    save.mutate(
      { id, draft: { ...d, tags: tags.split(",").map((s) => s.trim()).filter(Boolean) } },
      { onSuccess: onDone },
    );

  return (
    <Card className="grid gap-2.5 text-[12.5px]" aria-label={t(id ? "templates.editTitle" : "templates.newTitle")} role="region">
      <label className="grid gap-1">
        {t("templates.name")}
        <Input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </label>
      <label className="grid gap-1">
        {t("panel.systemPrompt")}
        <Textarea className="h-32 resize-y" value={d.system_prompt} onChange={(e) => setD({ ...d, system_prompt: e.target.value })} />
      </label>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1">
          {t("panel.provider")}
          <Select
            value={d.provider ?? ""}
            onChange={(e) => setD({ ...d, provider: (e.target.value || null) as ProviderName | null, model: e.target.value ? d.model : null })}
          >
            <option value="">{t("templates.keepChatModel")}</option>
            {(providers.data ?? []).map((p) => (
              <option key={p.name} value={p.name}>
                {t(`providers.${p.name}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid min-w-56 flex-1 gap-1">
          {t("panel.model")}
          <Input disabled={!d.provider} value={d.model ?? ""} onChange={(e) => setD({ ...d, model: e.target.value || null })} />
        </label>
        <label className="grid w-28 gap-1">
          {t("templates.temperature")}
          <Input
            type="number"
            min={0}
            max={2}
            step={0.1}
            value={temperature ?? ""}
            onChange={(e) =>
              setD({ ...d, params: e.target.value === "" ? {} : { ...d.params, temperature: Number(e.target.value) } })
            }
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={d.use_knowledge} onChange={(e) => setD({ ...d, use_knowledge: e.target.checked })} />
          {t("knowledge.useInChat")}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={d.use_memory} onChange={(e) => setD({ ...d, use_memory: e.target.checked })} />
          {t("memory.useInChat")}
        </label>
        <label className="flex items-center gap-1.5" title={t("myai.agentHint")}>
          <input type="checkbox" checked={d.agent_mode} onChange={(e) => setD({ ...d, agent_mode: e.target.checked })} />
          {t("agent.useInChat")}
        </label>
        <label className="flex items-center gap-1.5">
          {t("pivot.label")}
          <Select value={d.pivot_lang} onChange={(e) => setD({ ...d, pivot_lang: e.target.value as TemplateDraft["pivot_lang"] })}>
            <option value="">{t("pivot.off")}</option>
            <option value="en">{t("pivot.via", { lang: t("languages.en") })}</option>
            <option value="th">{t("pivot.via", { lang: t("languages.th") })}</option>
          </Select>
        </label>
      </div>
      <label className="grid gap-1">
        {t("templates.tags")}
        <Input value={tags} placeholder={t("templates.tagsPlaceholder")} onChange={(e) => setTags(e.target.value)} />
      </label>
      {save.isError && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, save.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="primary" disabled={!d.name.trim() || save.isPending} onClick={submit}>
          {t("common.save")}
        </Button>
        <Button onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </Card>
  );
}
