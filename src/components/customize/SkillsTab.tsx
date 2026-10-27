// Customize › Skills: instructions the model follows when a message fits them.
// Yours: switch on/off, edit, delete, create, import (.md / .zip, shown in full first).
// Discover: the skills that come with the app.
import { Check, Plus, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { useSettings, useUpdateSettings } from "@/api/settings";
import {
  type CatalogSkill,
  SKILL_ACCEPT,
  type Skill,
  type SkillImport,
  previewSkills,
  useSkillActions,
  useSkillCatalog,
  useSkills,
} from "@/api/skills";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { IgnoredFiles, ImportButton, SearchBox, type View, ViewSwitch, matches } from "./shared";
import { Pager, usePage } from "@/components/ui/Pager";

type Draft = { id?: string; name: string; description: string; body: string };

export function SkillsTab() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("yours");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [viewing, setViewing] = useState<CatalogSkill | null>(null);
  const [imported, setImported] = useState<{ file: File; preview: SkillImport } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const auto = useSettings().data?.values["skills.auto"] !== false;
  const updateSettings = useUpdateSettings();

  const readFile = (file: File) => {
    setImportError(null);
    previewSkills(file).then(
      (preview) => setImported({ file, preview }),
      (e) => setImportError(errorMessage(t, e)),
    );
  };

  return (
    <>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("skills.intro")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitch view={view} onChange={setView} />
        <SearchBox label={t("skills.search")} value={query} onChange={setQuery} />
        <Button onClick={() => setEditing({ name: "", description: "", body: "" })}>{t("skills.create")}</Button>
        <ImportButton label={t("skills.import")} accept={SKILL_ACCEPT} onFile={readFile} />
      </div>
      <label className="flex items-center gap-1.5 text-[12.5px]">
        <input type="checkbox" checked={auto} onChange={(e) => updateSettings.mutate({ "skills.auto": e.target.checked })} />
        <span className="wrap-anywhere">{t("skills.auto")}</span>
      </label>
      {importError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {importError}
        </p>
      )}
      {view === "yours" ? (
        <YourSkills query={query} onEdit={(s) => setEditing(s)} onDiscover={() => setView("discover")} />
      ) : (
        <DiscoverSkills query={query} onView={setViewing} />
      )}
      {editing && <SkillEditor draft={editing} onClose={() => setEditing(null)} />}
      {viewing && <CatalogSkillDialog skill={viewing} onClose={() => setViewing(null)} />}
      {imported && <ImportDialog file={imported.file} preview={imported.preview} onClose={() => setImported(null)} />}
    </>
  );
}

function YourSkills({ query, onEdit, onDiscover }: { query: string; onEdit: (d: Draft) => void; onDiscover: () => void }) {
  const { t } = useTranslation();
  const skills = useSkills();
  const { toggle, remove } = useSkillActions();
  const list = (skills.data ?? []).filter((s) => matches(`${s.name} ${s.description}`, query));
  const failed = toggle.error ?? remove.error;
  const page = usePage(list, query);

  if (skills.isSuccess && !skills.data.length) {
    return (
      <div className="grid justify-items-start gap-2 rounded-lg border border-dashed border-line p-4 text-[12.5px]">
        <p className="text-mute wrap-anywhere">{t("skills.empty")}</p>
        <Button variant="primary" onClick={onDiscover}>
          {t("skills.browse")}
        </Button>
      </div>
    );
  }
  return (
    <>
      {failed && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, failed)}
        </p>
      )}
      {skills.isSuccess && !list.length && <p className="text-[12.5px] text-mute">{t("skills.noMatch")}</p>}
      <ul className="grid gap-2">
        {page.items.map((s: Skill) => (
          <li key={s.id} className="flex flex-wrap items-start gap-3 rounded-lg border border-line bg-panel p-3">
            <input
              type="checkbox"
              className="mt-1"
              aria-label={t("skills.use", { name: s.name })}
              checked={s.enabled}
              onChange={(e) => toggle.mutate({ id: s.id, enabled: e.target.checked })}
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[13px] font-semibold">/{s.name}</span>
                {s.plugin && (
                  <span className="rounded-full border border-line px-2 text-[11px] text-mute">
                    {t("skills.fromPlugin", { name: s.plugin.name })}
                  </span>
                )}
                {s.plugin && !s.plugin.enabled && <span className="text-[11px] text-warn">{t("skills.pluginOff")}</span>}
              </span>
              <span className="block text-[12.5px] text-mute wrap-anywhere">{s.description}</span>
            </span>
            <span className="flex gap-1.5">
              <Button size="sm" onClick={() => onEdit({ id: s.id, name: s.name, description: s.description, body: s.body })}>
                {t("prompts.edit")}
              </Button>
              {!s.plugin && (
                <Button size="sm" variant="danger" onClick={() => remove.mutate(s.id)}>
                  {t("agent.remove")}
                </Button>
              )}
            </span>
          </li>
        ))}
      </ul>
      <Pager {...page.pager} />
    </>
  );
}

function DiscoverSkills({ query, onView }: { query: string; onView: (s: CatalogSkill) => void }) {
  const { t } = useTranslation();
  const catalog = useSkillCatalog();
  const { addFromCatalog } = useSkillActions();
  const list = (catalog.data ?? []).filter((s) => matches(`${s.name} ${s.description}`, query));
  return (
    <>
      {addFromCatalog.isError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, addFromCatalog.error)}
        </p>
      )}
      {catalog.isSuccess && !list.length && <p className="text-[12.5px] text-mute">{t("skills.noMatch")}</p>}
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {list.map((s) => (
          <li key={s.name} className="flex items-start gap-3 rounded-lg border border-line bg-panel p-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line">
              <Sparkles aria-hidden className="size-5" />
            </span>
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onView(s)}>
              <span className="block font-semibold">{s.name}</span>
              <span className="line-clamp-2 block text-[12.5px] text-mute wrap-anywhere">{s.description}</span>
              <span className="block text-xs text-mute">{t(`skills.category.${s.category}`)}</span>
            </button>
            <AddButton installed={s.installed} name={s.name} busy={addFromCatalog.isPending} onAdd={() => addFromCatalog.mutate(s.name)} />
          </li>
        ))}
      </ul>
    </>
  );
}

export function AddButton({ installed, name, busy, onAdd }: { installed: boolean; name: string; busy?: boolean; onAdd: () => void }) {
  const { t } = useTranslation();
  if (installed) {
    return (
      <span
        role="img"
        aria-label={t("customize.added", { name })}
        title={t("customize.added", { name })}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-ok/40 bg-ok/15 text-ok"
      >
        <Check aria-hidden className="size-4" />
      </span>
    );
  }
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onAdd}
      aria-label={t("customize.add", { name })}
      title={t("customize.add", { name })}
      className="inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-line hover:border-acc hover:bg-acc-soft disabled:opacity-45"
    >
      <Plus aria-hidden className="size-4" />
    </button>
  );
}

function CatalogSkillDialog({ skill, onClose }: { skill: CatalogSkill; onClose: () => void }) {
  const { t } = useTranslation();
  const { addFromCatalog } = useSkillActions();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={skill.name}
        description={skill.description}
        className="w-[min(680px,94vw)]"
        footer={
          <>
            <Button onClick={onClose}>{t("common.close")}</Button>
            {!skill.installed && (
              <Button variant="primary" disabled={addFromCatalog.isPending} onClick={() => addFromCatalog.mutate(skill.name, { onSuccess: onClose })}>
                {t("customize.addShort")}
              </Button>
            )}
          </>
        }
      >
        <pre className="px-[18px] py-3 font-mono text-[12px] whitespace-pre-wrap wrap-anywhere">{skill.body}</pre>
      </DialogContent>
    </Dialog>
  );
}

function SkillEditor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { t } = useTranslation();
  const { save } = useSkillActions();
  const [d, setD] = useState(draft);
  const ok = d.name.trim() && d.description.trim() && d.body.trim();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={draft.id ? t("skills.editTitle", { name: draft.name }) : t("skills.create")}
        description={t("skills.editorHint")}
        className="w-[min(720px,94vw)]"
        footer={
          <>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <Button variant="primary" disabled={!ok || save.isPending} onClick={() => save.mutate(d, { onSuccess: onClose })}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="grid gap-2 px-[18px] py-3 text-[12.5px]">
          <Input aria-label={t("skills.name")} placeholder={t("skills.namePlaceholder")} maxLength={64} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          <Input
            aria-label={t("skills.description")}
            placeholder={t("skills.descriptionPlaceholder")}
            maxLength={1024}
            value={d.description}
            onChange={(e) => setD({ ...d, description: e.target.value })}
          />
          <Textarea
            aria-label={t("skills.body")}
            placeholder={t("skills.bodyPlaceholder")}
            className="h-[40vh] font-mono text-[12.5px]"
            maxLength={20000}
            value={d.body}
            onChange={(e) => setD({ ...d, body: e.target.value })}
          />
          {save.isError && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorMessage(t, save.error)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({ file, preview, onClose }: { file: File; preview: SkillImport; onClose: () => void }) {
  const { t } = useTranslation();
  const { importFile } = useSkillActions();
  const clash = preview.skills.some((s) => s.exists);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("skills.importTitle", { count: preview.skills.length })}
        description={t("skills.importHint")}
        className="w-[min(760px,94vw)]"
        footer={
          <>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <Button variant="primary" disabled={clash || importFile.isPending} onClick={() => importFile.mutate(file, { onSuccess: onClose })}>
              {t("customize.addShort")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 px-[18px] py-3 text-[12.5px]">
          {preview.skills.map((s) => (
            <section key={s.name} aria-label={s.name} className="grid gap-1 rounded-md border border-line p-2">
              <h3 className="font-mono font-semibold">/{s.name}</h3>
              <p className="text-mute wrap-anywhere">{s.description}</p>
              {s.exists && <p className="text-rec">{t("skills.exists", { name: s.name })}</p>}
              <pre className="max-h-56 overflow-auto rounded bg-bg p-2 font-mono text-[11.5px] whitespace-pre-wrap wrap-anywhere">{s.body}</pre>
            </section>
          ))}
          <IgnoredFiles files={preview.ignored} />
          {importFile.isError && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorMessage(t, importFile.error)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
