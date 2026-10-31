import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Ellipsis } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import {
  type AIDraft,
  deletePreview,
  importPackage,
  type MyAI,
  packageUrl,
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
import { Avatar, AvatarPicker } from "@/components/ui/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { formatGB } from "@/lib/format";
import { useUi } from "@/stores/ui";
import { Pager, usePage } from "@/components/ui/Pager";

/** My AI: the user's own models. Each has a folder for its data and, later, its
 * trained versions; chats use it through the provider "My AI". */
export function MyAIPage() {
  const { t } = useTranslation();
  const ais = useMyAIs();
  const importer = useImportAIs();
  const fileInput = useRef<HTMLInputElement>(null);
  const [creating, setCreating] = useState(false);
  // the AI whose training page is open (like a voice in Voices), else the list
  const [trainingId, setTrainingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [uploading, setUploading] = useState<number | null>(null); // a .zip being imported (0..1)
  const qc = useQueryClient();
  const items = ais.data?.items ?? [];
  const page = usePage(items);
  const trainingAI = items.find((a) => a.id === trainingId) ?? null;
  // a .zip from "Download as .zip" becomes a new AI with its data and trained versions
  const importZip = (file: File) => {
    setNotice(null);
    setUploading(0);
    importPackage(file, setUploading).then(
      (r) => {
        setUploading(null);
        void qc.invalidateQueries({ queryKey: ["myai"] });
        setNotice(r.pending.length ? t("myai.packagePending", { name: r.ai.name }) : t("myai.packageReady", { name: r.ai.name }));
      },
      (e) => {
        setUploading(null);
        setNotice(errorMessage(t, e));
      },
    );
  };

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold wrap-anywhere">
          {trainingAI ? t("myai.trainingOf", { name: trainingAI.name }) : t("nav.myai")}
        </h2>
        {trainingAI ? (
          <Button onClick={() => setTrainingId(null)}>
            <ArrowLeft aria-hidden className="size-4" />
            {t("myai.backToList")}
          </Button>
        ) : (
          <Button variant="primary" onClick={() => setCreating(true)}>
            {t("myai.create")}
          </Button>
        )}
        <Button className={trainingAI ? "hidden" : undefined} disabled={uploading !== null} onClick={() => fileInput.current?.click()}>
          {uploading !== null ? t("myai.packageUploading", { percent: Math.round(uploading * 100) }) : t("myai.import")}
        </Button>
        <Button
          className={trainingAI ? "hidden" : undefined}
          title={t("myai.exportAllHint")}
          onClick={() =>
            // the settings of every AI (no data, files or paths): Import reads it back
            void api<unknown>("/api/myai/export").then(
              (data) => saveFile({ filename: "my-ai-settings.json", mime: "application/json", content: JSON.stringify(data, null, 2) }),
              (e) => setNotice(errorMessage(t, e)),
            )
          }
        >
          {t("myai.exportAll")}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,.zip,application/json,application/zip"
          className="hidden"
          aria-label={t("myai.import")}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            if (file.name.toLowerCase().endsWith(".zip")) return importZip(file);
            void file.text().then((text) =>
              importer.mutate(text, {
                onSuccess: (r) => setNotice(t("myai.imported", { imported: r.imported, skipped: r.skipped })),
                onError: (err) => setNotice(errorMessage(t, err)),
              }),
            );
          }}
        />
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-3 text-[12.5px]">
          {trainingAI ? (
            <ul className="grid grid-cols-[minmax(0,1fr)]">
              <AIRow ai={trainingAI} training />
            </ul>
          ) : (
            <>
              <p className="text-mute wrap-anywhere">{t("myai.intro")}</p>
              <p className="text-mute wrap-anywhere">{t("myai.packageHint")}</p>
              {notice && (
                <p role="status" className="wrap-anywhere">
                  {notice}
                </p>
              )}
              {ais.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, ais.error)}</p>}
              {ais.data && <FolderSetting root={ais.data.root} />}
              {creating && <CreateAIWizard onDone={() => setCreating(false)} />}
              {ais.isSuccess && !items.length && !creating && <p className="text-mute">{t("myai.empty")}</p>}
              <ul className="grid grid-cols-[minmax(0,1fr)] gap-2">
                {page.items.map((ai) => (
                  <AIRow key={ai.id} ai={ai} onTrain={() => setTrainingId(ai.id)} />
                ))}
              </ul>
              <Pager {...page.pager} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Where new AI folders go. Existing AIs keep their folder. */
function FolderSetting({ root }: { root: string }) {
  const { t } = useTranslation();
  const saved = useSettings().data?.values?.["myai.folder"] ?? "";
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

// a button whose panel is open below the row: clearly marked, so it is plain which one it is
const OPEN = "border-acc bg-acc-soft font-semibold text-acc";

/** One AI's card. On its training page (`training`) the parts of training follow under it;
 * in the list, Train opens that page (`onTrain`). */
function AIRow({ ai, training = false, onTrain }: { ai: MyAI; training?: boolean; onTrain?: () => void }) {
  const { t } = useTranslation();
  const chat = useChatWithAI();
  const duplicate = useDuplicateAI();
  const status = useSetAIStatus();
  const selectChat = useUi((s) => s.selectChat);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [packing, setPacking] = useState(false); // the "Download as .zip" choices are open
  const [withRuns, setWithRuns] = useState(false);
  const error = chat.error ?? duplicate.error ?? status.error;
  const archived = ai.status === "archived";
  const base = ai.base_model ? `${t(`providers.${ai.base_provider}`)} · ${ai.base_model}` : null;

  return (
    <li className="grid gap-6">
      <Card className="grid gap-4">
        <div className="flex flex-wrap items-start gap-3">
          {/* the AI's emoji (or initial), its name, and what it is in pills under it */}
          <Avatar name={ai.name} icon={ai.icon} />
          <div className="grid min-w-0 flex-1 gap-1.5">
            <span className="text-base font-semibold wrap-anywhere">{ai.name}</span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Pill>{t(`myai.methods.${ai.method}.title`)}</Pill>
              <Pill tone={ai.status === "ready" ? "ok" : "default"}>{t(`myai.status.${ai.status}`)}</Pill>
              <Pill>{t("myai.versionN", { n: ai.version })}</Pill>
              {ai.trained ? <Pill tone="ok">{t("myai.trained")}</Pill> : <Pill>{t("myai.notTrained")}</Pill>}
              {ai.agent_mode && <Pill tone="warn">{t("agent.useInChat")}</Pill>}
            </div>
          </div>
          {/* the three used most; the rest in the menu */}
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={!!ai.unusable_reason || chat.isPending}
              onClick={() => chat.mutate(ai.id, { onSuccess: (c) => selectChat(c.id) })}
            >
              {t("myai.openInChat")}
            </Button>
            {onTrain && <Button onClick={onTrain}>{t("myai.train")}</Button>}
            <Button aria-expanded={editing} className={editing ? OPEN : undefined} onClick={() => setEditing(!editing)}>
              {t("myai.edit")}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="px-2" aria-label={t("myai.moreActions", { name: ai.name })} title={t("myai.moreActions", { name: ai.name })}>
                  <Ellipsis aria-hidden className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-52">
                <DropdownMenuItem onSelect={() => setPacking(true)}>{t("myai.packageDownload")}</DropdownMenuItem>
                <DropdownMenuItem disabled={duplicate.isPending} onSelect={() => duplicate.mutate(ai.id)}>
                  {t("myai.duplicate")}
                </DropdownMenuItem>
                {!archived && (
                  <DropdownMenuItem onSelect={() => status.mutate({ id: ai.id, status: ai.status === "ready" ? "draft" : "ready" })}>
                    {t(ai.status === "ready" ? "myai.markDraft" : "myai.markReady")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => status.mutate({ id: ai.id, status: archived ? "draft" : "archived" })}>
                  {t(archived ? "myai.unarchive" : "myai.archive")}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-rec" onSelect={() => setDeleting(true)}>
                  {t("myai.delete")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        {packing && (
          <div className="flex flex-wrap items-center gap-3 rounded-md border border-line p-2">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={withRuns} onChange={(e) => setWithRuns(e.target.checked)} />
              {t("myai.packageTraining")}
            </label>
            <a
              href={packageUrl(ai.id, withRuns)}
              download
              onClick={() => setPacking(false)}
              className="rounded-md bg-acc px-2.5 py-1 font-semibold text-acc-ink hover:opacity-90"
            >
              {t("myai.packageSave")}
            </a>
            <span className="basis-full text-mute wrap-anywhere">{t("myai.packageSaveHint")}</span>
          </div>
        )}
        {/* what it is built from, as small boxes side by side */}
        <dl className="grid gap-2 min-[900px]:grid-cols-3">
          {base && (
            <div className="grid min-w-0 content-start gap-0.5 rounded-lg bg-panel-2 px-3 py-2">
              <dt className="text-xs text-mute">{t(ai.method === "distill" ? "myai.student" : "myai.base")}</dt>
              <dd className="wrap-anywhere">{base}</dd>
            </div>
          )}
          {ai.method === "distill" && (
            <div className="grid min-w-0 content-start gap-0.5 rounded-lg bg-panel-2 px-3 py-2">
              <dt className="text-xs text-mute">{t("myai.teacher")}</dt>
              <dd className="wrap-anywhere">{ai.teacher_model ? `${t(`providers.${ai.teacher_provider}`)} · ${ai.teacher_model}` : t("myai.teacherMissing")}</dd>
            </div>
          )}
          <div className="grid min-w-0 content-start gap-0.5 rounded-lg bg-panel-2 px-3 py-2">
            <dt className="text-xs text-mute">{t("myai.folder")}</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <code className="min-w-0 truncate font-mono text-[12px]" title={ai.folder}>
                {ai.folder}
              </code>
              <CopyButton text={ai.folder} label={t("myai.copyPath")} className="shrink-0 px-2 py-0.5 text-xs" />
            </dd>
          </div>
        </dl>
        {ai.unusable_reason && <p className="text-mute wrap-anywhere">{t(`myai.unusable.${ai.unusable_reason}`)}</p>}
        {error && <p className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
        {editing && <AIEditor ai={ai} onDone={() => setEditing(false)} />}
        {deleting && <DeleteAI ai={ai} onDone={() => setDeleting(false)} />}
      </Card>
      {/* under the AI's card: each part of training is a card of its own on the page */}
      {training && <TrainingPanel ai={ai} />}
    </li>
  );
}

/** Saving makes a new version; chats keep the version they started with. */
function AIEditor({ ai, onDone }: { ai: MyAI; onDone: () => void }) {
  const { t } = useTranslation();
  const save = useSaveAI();
  const [draft, setDraft] = useState<AIDraft>(ai);
  return (
    <div className="grid gap-4 border-t border-line pt-4" role="region" aria-label={t("myai.editTitle")}>
      <h4 className="text-[14px] font-semibold">{t("myai.editTitle")}</h4>
      <div className="flex items-end gap-3">
        <AvatarPicker name={draft.name} icon={draft.icon} onPick={(icon) => setDraft({ ...draft, icon })} />
        <label className="grid flex-1 gap-1">
          {t("myai.name")}
          <Input value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </label>
      </div>
      <ModelFields draft={draft} setDraft={setDraft} selfId={ai.id} />
      <BehaviorFields draft={draft} setDraft={setDraft} />
      <p className="text-mute wrap-anywhere">{t("myai.newVersionHint")}</p>
      {save.isError && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, save.error)}
        </p>
      )}
      {/* the actions in a bar at the foot of the form */}
      <div className="flex justify-end gap-2 rounded-lg bg-panel-2 px-3 py-2">
        <Button onClick={onDone}>{t("common.cancel")}</Button>
        <Button variant="primary" disabled={!draft.name.trim() || save.isPending} onClick={() => save.mutate({ id: ai.id, draft }, { onSuccess: onDone })}>
          {t("common.save")}
        </Button>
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
