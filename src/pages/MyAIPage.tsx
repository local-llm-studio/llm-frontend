import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import {
  type AIDraft,
  deletePreview,
  exportAIs,
  type MyAI,
  useChatWithAI,
  useDeleteAI,
  useDuplicateAI,
  useImportAIs,
  useMyAIs,
  useSaveAI,
  useSetAIStatus,
} from "@/api/myai";
import { useSettings, useUpdateSettings } from "@/api/settings";
import { CopyButton } from "@/components/chat/CopyButton";
import { BehaviorFields, ModelFields } from "@/components/myai/AIFields";
import { CreateAIWizard } from "@/components/myai/CreateAIWizard";
import { TrainingPanel } from "@/components/myai/TrainingPanel";
import { Button } from "@/components/ui/button";
import { Card, Pill } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatGB } from "@/lib/format";
import { useUi } from "@/stores/ui";

/** My AI: the user's own models (PHASE9.md). Each has a folder for its data and, later, its
 * trained versions; chats use it through the provider "My AI". */
export function MyAIPage() {
  const { t } = useTranslation();
  const ais = useMyAIs();
  const importer = useImportAIs();
  const fileInput = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const items = ais.data?.items ?? [];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("nav.myai")}</h2>
        <Button variant="primary" onClick={() => setCreating(true)}>
          {t("myai.create")}
        </Button>
        <Button onClick={() => fileInput.current?.click()}>{t("myai.import")}</Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="hidden"
          aria-label={t("myai.import")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            void file.text().then((text) =>
              importer.mutate(text, {
                onSuccess: (r) => setNotice(t("myai.imported", { imported: r.imported, skipped: r.skipped })),
                onError: (err) => setNotice(errorMessage(t, err)),
              }),
            );
          }}
        />
        <Button disabled={!items.length} onClick={() => void exportAIs().then(saveFile, (e) => setNotice(errorMessage(t, e)))}>
          {t("myai.export")}
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] gap-3 text-[12.5px]">
          <p className="text-mute wrap-anywhere">{t("myai.intro")}</p>
          {notice && (
            <p role="status" className="wrap-anywhere">
              {notice}
            </p>
          )}
          {ais.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, ais.error)}</p>}
          {ais.data && <FolderSetting root={ais.data.root} />}
          {creating && <CreateAIWizard onDone={() => setCreating(false)} />}
          {ais.isSuccess && !items.length && !creating && <p className="text-mute">{t("myai.empty")}</p>}
          <ul className="grid gap-2">
            {items.map((ai) => (
              <AIRow key={ai.id} ai={ai} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Where new AI folders go. Existing AIs keep their folder. */
function FolderSetting({ root }: { root: string }) {
  const { t } = useTranslation();
  const saved = useSettings().data?.values["myai.folder"] ?? "";
  const update = useUpdateSettings();
  const [value, setValue] = useState<string | null>(null);
  return (
    <Card className="grid gap-1.5">
      <span className="font-semibold">{t("myai.folderTitle")}</span>
      <code className="rounded bg-code px-2 py-1 text-code-ink wrap-anywhere">{root}</code>
      {value === null ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setValue(saved)}>
            {t("myai.changeFolder")}
          </Button>
          <span className="text-mute wrap-anywhere">{t("myai.folderHint")}</span>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update.mutate({ "myai.folder": value.trim() }, { onSuccess: () => setValue(null) });
          }}
        >
          <Input
            className="min-w-64 flex-1"
            aria-label={t("myai.folderTitle")}
            placeholder={t("myai.folderPlaceholder")}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
          <Button size="sm" type="submit" variant="primary" disabled={update.isPending}>
            {t("common.save")}
          </Button>
          <Button size="sm" type="button" onClick={() => setValue(null)}>
            {t("common.cancel")}
          </Button>
          {update.isError && <span className="w-full text-rec wrap-anywhere">{errorMessage(t, update.error)}</span>}
        </form>
      )}
    </Card>
  );
}

function AIRow({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const chat = useChatWithAI();
  const duplicate = useDuplicateAI();
  const status = useSetAIStatus();
  const selectChat = useUi((s) => s.selectChat);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [training, setTraining] = useState(false);
  const error = chat.error ?? duplicate.error ?? status.error;
  const archived = ai.status === "archived";
  const base = ai.base_model ? `${t(`providers.${ai.base_provider}`)} · ${ai.base_model}` : null;

  return (
    <li>
      <Card className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[13px] font-semibold wrap-anywhere">{ai.name}</span>
          <Pill>{t(`myai.methods.${ai.method}.title`)}</Pill>
          <Pill tone={ai.status === "ready" ? "ok" : "default"}>{t(`myai.status.${ai.status}`)}</Pill>
          <Pill>{t("myai.versionN", { n: ai.version })}</Pill>
          {ai.trained ? <Pill tone="ok">{t("myai.trained")}</Pill> : <Pill>{t("myai.notTrained")}</Pill>}
          {ai.agent_mode && <Pill tone="warn">{t("agent.useInChat")}</Pill>}
          <span className="flex-1" />
          <Button
            size="sm"
            variant="primary"
            disabled={!!ai.unusable_reason || chat.isPending}
            onClick={() => chat.mutate(ai.id, { onSuccess: (c) => selectChat(c.id) })}
          >
            {t("myai.openInChat")}
          </Button>
          <Button size="sm" aria-expanded={training} onClick={() => setTraining(!training)}>
            {t("myai.train")}
          </Button>
          <Button size="sm" onClick={() => setEditing(!editing)}>
            {t("myai.edit")}
          </Button>
          <Button size="sm" disabled={duplicate.isPending} onClick={() => duplicate.mutate(ai.id)}>
            {t("myai.duplicate")}
          </Button>
          {!archived && (
            <Button size="sm" onClick={() => status.mutate({ id: ai.id, status: ai.status === "ready" ? "draft" : "ready" })}>
              {t(ai.status === "ready" ? "myai.markDraft" : "myai.markReady")}
            </Button>
          )}
          <Button size="sm" onClick={() => status.mutate({ id: ai.id, status: archived ? "draft" : "archived" })}>
            {t(archived ? "myai.unarchive" : "myai.archive")}
          </Button>
          <Button size="sm" variant="danger" onClick={() => setDeleting(true)}>
            {t("myai.delete")}
          </Button>
        </div>
        <dl className="grid grid-cols-1 gap-x-3 gap-y-1 sm:grid-cols-[160px_1fr]">
          {base && (
            <>
              <dt className="text-mute">{t(ai.method === "distill" ? "myai.student" : "myai.base")}</dt>
              <dd className="wrap-anywhere">{base}</dd>
            </>
          )}
          {ai.method === "distill" && (
            <>
              <dt className="text-mute">{t("myai.teacher")}</dt>
              <dd className="wrap-anywhere">{ai.teacher_model ? `${t(`providers.${ai.teacher_provider}`)} · ${ai.teacher_model}` : t("myai.teacherMissing")}</dd>
            </>
          )}
          <dt className="text-mute">{t("myai.folder")}</dt>
          <dd className="flex flex-wrap items-center gap-1.5">
            <code className="rounded bg-code px-1.5 text-code-ink wrap-anywhere">{ai.folder}</code>
            <CopyButton text={ai.folder} label={t("myai.copyPath")} className="px-2 py-0.5 text-xs" />
          </dd>
        </dl>
        {ai.unusable_reason && <p className="text-mute wrap-anywhere">{t(`myai.unusable.${ai.unusable_reason}`)}</p>}
        {error && <p className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
        {editing && <AIEditor ai={ai} onDone={() => setEditing(false)} />}
        {training && <TrainingPanel ai={ai} />}
        {deleting && <DeleteAI ai={ai} onDone={() => setDeleting(false)} />}
      </Card>
    </li>
  );
}

/** Saving makes a new version; chats keep the version they started with. */
function AIEditor({ ai, onDone }: { ai: MyAI; onDone: () => void }) {
  const { t } = useTranslation();
  const save = useSaveAI();
  const [draft, setDraft] = useState<AIDraft>(ai);
  return (
    <div className="grid gap-3 border-t border-line pt-3" role="region" aria-label={t("myai.editTitle")}>
      <label className="grid gap-1">
        {t("myai.name")}
        <Input value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
      </label>
      <ModelFields draft={draft} setDraft={setDraft} selfId={ai.id} />
      <BehaviorFields draft={draft} setDraft={setDraft} />
      <p className="text-mute wrap-anywhere">{t("myai.newVersionHint")}</p>
      {save.isError && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, save.error)}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="primary" disabled={!draft.name.trim() || save.isPending} onClick={() => save.mutate({ id: ai.id, draft }, { onSuccess: onDone })}>
          {t("common.save")}
        </Button>
        <Button onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </div>
  );
}

/** Says what goes: the AI, and its folder only if ticked. Chats that used it are kept. */
function DeleteAI({ ai, onDone }: { ai: MyAI; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const del = useDeleteAI();
  const [files, setFiles] = useState(false);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof deletePreview>> | null>(null);
  useEffect(() => {
    void deletePreview(ai.id).then(setPreview, () => setPreview(null));
  }, [ai.id]);
  return (
    <div role="alertdialog" aria-label={t("myai.deleteTitle", { name: ai.name })} className="grid gap-2 rounded-md border border-rec p-2.5">
      <span className="font-semibold wrap-anywhere">{t("myai.deleteTitle", { name: ai.name })}</span>
      {preview && <span className="wrap-anywhere">{t("myai.deleteChats", { count: preview.chats })}</span>}
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-0.5" checked={files} disabled={!preview?.exists} onChange={(e) => setFiles(e.target.checked)} />
        <span className="wrap-anywhere">
          {preview?.exists
            ? t("myai.deleteFiles", { count: preview.files, size: formatGB(preview.bytes, i18n.language, 2), folder: preview.folder })
            : t("myai.folderGone")}
        </span>
      </label>
      {del.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, del.error)}</span>}
      <div className="flex gap-2">
        <Button size="sm" variant="danger" disabled={del.isPending} onClick={() => del.mutate({ id: ai.id, deleteFiles: files }, { onSuccess: onDone })}>
          {t("myai.deleteYes")}
        </Button>
        <Button size="sm" onClick={onDone}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
