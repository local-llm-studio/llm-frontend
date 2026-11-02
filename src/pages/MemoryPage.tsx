import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, errorMessage } from "@/api/client";
import { type ChatFolder, useFolders } from "@/api/folders";
import { type MemoryFact, useDeleteMemory, useMemories, useSaveMemory } from "@/api/memories";
import { useSettings, useUpdateSettings } from "@/api/settings";
import { SecretWarning } from "@/components/chat/MemoryProposals";
import { Button } from "@/components/ui/button";
import { Card, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useDebounced } from "@/lib/useDebounced";
import { Pager, usePage } from "@/components/ui/Pager";

/** Long-term memory: facts the user approved. Enabled ones go into chats that use memory. */
export function MemoryPage() {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const q = useDebounced(query.trim(), 250);
  const memories = useMemories(q);
  const projects = useFolders().data ?? [];
  // "" all, "global" every chat, else one project's own
  const [where, setWhere] = useState("");
  const shown = (memories.data ?? []).filter((m) => !where || (where === "global" ? !m.project_id : m.project_id === where));
  const page = usePage(shown, `${q}|${where}`);
  const settings = useSettings().data?.values;
  const updateSettings = useUpdateSettings();

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("memory.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[900px] grid-cols-[minmax(0,1fr)] gap-3">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("memory.intro")}</p>
          {settings && (
            <label className="flex items-start gap-2 text-[12.5px]">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={settings["memory.propose"]}
                onChange={(e) => updateSettings.mutate({ "memory.propose": e.target.checked })}
              />
              <span>
                {t("memory.propose")}
                <span className="block text-mute">{t("memory.proposeHint")}</span>
              </span>
            </label>
          )}
          <AddMemory />
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="search"
              className="max-w-sm flex-1"
              aria-label={t("memory.search")}
              placeholder={t("memory.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {projects.length > 0 && (
              <Select aria-label={t("memory.where")} value={where} onChange={(e) => setWhere(e.target.value)}>
                <option value="">{t("memory.whereAll")}</option>
                <option value="global">{t("memory.everyChat")}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {projectName(p)}
                  </option>
                ))}
              </Select>
            )}
          </div>
          {memories.isError && <p className="text-rec">{errorMessage(t, memories.error)}</p>}
          {memories.isSuccess && shown.length === 0 && <p className="text-mute">{t("memory.empty")}</p>}
          <ul className="grid gap-2">
            {page.items.map((m) => (
              <MemoryRow key={m.id} fact={m} projects={projects} />
            ))}
          </ul>
          <Pager {...page.pager} />
        </div>
      </div>
    </section>
  );
}

function useSaveWithWarning() {
  const save = useSaveMemory();
  const secret = save.error instanceof ApiError && save.error.code === "MEMORY_LOOKS_SECRET";
  return { save, secret, reasons: secret ? (save.error as ApiError).params.reasons : null };
}

const projectName = (p: ChatFolder) => (p.icon ? `${p.icon} ${p.name}` : p.name);

/** A project's own memories (its page): add, edit, move to every chat, delete. */
export function ProjectMemories({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const memories = useMemories();
  const projects = useFolders().data ?? [];
  const own = (memories.data ?? []).filter((m) => m.project_id === projectId);
  return (
    <div className="grid gap-2">
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("memory.projectHint")}</p>
      <AddMemory projectId={projectId} />
      {memories.isSuccess && own.length === 0 && <p className="text-[12.5px] text-mute">{t("memory.projectEmpty")}</p>}
      <ul className="grid gap-2">
        {own.map((m) => (
          <MemoryRow key={m.id} fact={m} projects={projects} />
        ))}
      </ul>
    </div>
  );
}

function AddMemory({ projectId }: { projectId?: string }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const { save, secret, reasons } = useSaveWithWarning();
  const submit = (confirm = false) =>
    save.mutate(
      { draft: { text, confirm, ...(projectId ? { project_id: projectId, set_project: true } : {}) } },
      { onSuccess: () => setText("") },
    );
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          className="min-w-0 flex-1"
          aria-label={t("memory.addLabel")}
          placeholder={t("memory.addPlaceholder")}
          maxLength={500}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (save.isError) save.reset();
          }}
        />
        <Button type="submit" variant="primary" disabled={!text.trim() || save.isPending}>
          {t("memory.add")}
        </Button>
      </form>
      {secret && (
        <div className="flex flex-wrap items-center gap-2">
          <SecretWarning reasons={reasons} />
          <Button size="sm" variant="danger" onClick={() => submit(true)}>
            {t("memory.saveAnyway")}
          </Button>
        </div>
      )}
      {save.isError && !secret && <p className="text-rec">{errorMessage(t, save.error)}</p>}
    </Card>
  );
}

function MemoryRow({ fact, projects }: { fact: MemoryFact; projects: ChatFolder[] }) {
  const { t } = useTranslation();
  const { save, secret, reasons } = useSaveWithWarning();
  const del = useDeleteMemory();
  const [text, setText] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const put = (
    changes: { text?: string; enabled?: boolean; confirm?: boolean; project_id?: string | null; set_project?: boolean },
    onSuccess?: () => void,
  ) =>
    save.mutate(
      { id: fact.id, draft: { text: fact.text, tags: fact.tags, enabled: fact.enabled, ...changes } },
      { onSuccess },
    );

  return (
    <li>
      <Card className="grid gap-1.5 text-[12.5px]">
        <div className="flex flex-wrap items-start gap-2">
          <label className="flex items-center gap-1.5" title={t("memory.enabledHint")}>
            <input type="checkbox" checked={fact.enabled} onChange={(e) => put({ enabled: e.target.checked })} />
            <span className="sr-only">{t("memory.enabled")}</span>
          </label>
          {text === null ? (
            <p className={fact.enabled ? "min-w-48 flex-1 wrap-anywhere" : "min-w-48 flex-1 text-mute line-through wrap-anywhere"}>
              {fact.text}
            </p>
          ) : (
            <Input className="min-w-48 flex-1" aria-label={t("memory.fact")} value={text} onChange={(e) => setText(e.target.value)} />
          )}
          {fact.tags.map((tag) => (
            <Pill key={tag}>{tag}</Pill>
          ))}
          {projects.length > 0 && (
            <Select
              className="max-w-44 px-1.5 py-0.5 text-[12px]"
              aria-label={t("memory.usedIn")}
              title={t("memory.usedIn")}
              value={fact.project_id ?? ""}
              onChange={(e) => put({ project_id: e.target.value || null, set_project: true })}
            >
              <option value="">{t("memory.everyChat")}</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {projectName(p)}
                </option>
              ))}
            </Select>
          )}
          {text === null ? (
            <Button size="sm" onClick={() => setText(fact.text)}>
              {t("memory.edit")}
            </Button>
          ) : (
            <>
              <Button size="sm" variant="primary" disabled={!text.trim()} onClick={() => put({ text }, () => setText(null))}>
                {t("common.save")}
              </Button>
              <Button size="sm" onClick={() => setText(null)}>
                {t("common.cancel")}
              </Button>
            </>
          )}
          {confirm ? (
            <>
              <Button size="sm" variant="danger" onClick={() => del.mutate(fact.id)}>
                {t("memory.deleteYes")}
              </Button>
              <Button size="sm" onClick={() => setConfirm(false)}>
                {t("common.cancel")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
              {t("memory.delete")}
            </Button>
          )}
        </div>
        {secret && (
          <div className="flex flex-wrap items-center gap-2">
            <SecretWarning reasons={reasons} />
            <Button size="sm" variant="danger" onClick={() => put({ text: text ?? fact.text, confirm: true }, () => setText(null))}>
              {t("memory.saveAnyway")}
            </Button>
          </div>
        )}
        {save.isError && !secret && <p className="text-rec">{errorMessage(t, save.error)}</p>}
      </Card>
    </li>
  );
}
