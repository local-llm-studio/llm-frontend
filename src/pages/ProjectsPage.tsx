// Projects (like Claude's): every chat folder as a card. A project keeps its own instructions and
// documents (Phase 11 item 86); opening one lists its chats and starts new chats inside it.
import { ArrowLeft, FolderCog, FolderOpen, FolderPlus, MessageSquare, Plus, Search, Settings2 } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useCreateChat } from "@/api/chats";
import { api, errorMessage } from "@/api/client";
import { type ChatFolder, useCreateFolder, useFolders, useUpdateProject } from "@/api/folders";
import { DOCUMENT_ACCEPT, uploadDocument, useKnowledgeStatus } from "@/api/knowledge";
import { ProjectDialog } from "@/components/shell/ProjectDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { formatListDate } from "@/lib/format";
import { useUi } from "@/stores/ui";
import { useQueryClient } from "@tanstack/react-query";

export const isProject = (f: ChatFolder) => !!f.instructions || f.document_ids != null;

export function ProjectsPage() {
  const { t } = useTranslation();
  const folders = useFolders();
  const chats = useChats().data ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState(false);

  const list = folders.data ?? [];
  const open = list.find((f) => f.id === openId);
  const q = query.trim().toLowerCase();
  const shown = list.filter((f) => !q || `${f.name} ${f.instructions ?? ""}`.toLowerCase().includes(q));

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[960px] gap-3">
          {open ? (
            <ProjectView folder={open} onBack={() => setOpenId(null)} />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="flex-1 text-xl font-semibold">{t("projects.title")}</h2>
                <Button variant="primary" onClick={() => setNaming(true)}>
                  <Plus aria-hidden className="size-4" />
                  {t("projects.new")}
                </Button>
              </div>
              <p className="text-[12.5px] text-mute wrap-anywhere">{t("projects.intro")}</p>
              <div className="relative max-w-sm">
                <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-mute" />
                <Input
                  type="search"
                  className="w-full pl-8"
                  aria-label={t("projects.search")}
                  placeholder={t("projects.search")}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              {folders.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, folders.error)}</p>}
              {folders.isSuccess && list.length === 0 && <p className="text-mute wrap-anywhere">{t("projects.empty")}</p>}
              {list.length > 0 && shown.length === 0 && <p className="text-mute">{t("projects.noMatch")}</p>}
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {shown.map((f) => {
                  const count = chats.filter((c) => c.folder_id === f.id).length;
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(f.id)}
                        className="flex h-full w-full flex-col gap-1 rounded-lg border border-line bg-panel p-3 text-left hover:border-acc"
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          {isProject(f) ? (
                            <FolderCog aria-hidden className="size-4 shrink-0 text-acc" />
                          ) : (
                            <FolderOpen aria-hidden className="size-4 shrink-0 text-mute" />
                          )}
                          <span className="truncate">{f.name}</span>
                        </span>
                        <span className="line-clamp-2 text-[12.5px] text-mute wrap-anywhere">
                          {f.instructions?.trim() || t("projects.noInstructions")}
                        </span>
                        <span className="text-xs text-mute">{t("projects.chats", { count })}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
      {naming && <NewProjectDialog onClose={() => setNaming(false)} onCreated={(id) => setOpenId(id)} />}
    </section>
  );
}

const MAX_FOLDER_FILES = 200;

/** Files of a chosen folder that Knowledge can read (by extension), at most MAX_FOLDER_FILES. */
export function readableFiles(files: File[]): { use: File[]; skipped: number } {
  // a whole folder adds documents only: its photos would each need OCR
  const ok = new Set(DOCUMENT_ACCEPT.split(","));
  const readable = files.filter((f) => ok.has(f.name.slice(f.name.lastIndexOf(".")).toLowerCase()));
  const use = readable.slice(0, MAX_FOLDER_FILES);
  return { use, skipped: files.length - use.length };
}

/** "Create a project" (like Claude): a name, what it is for (the project's instructions), and
 * optionally a folder on this PC whose files become the project's documents. The browser reads
 * the chosen files and they are copied into Knowledge; the app never reads paths on its own. */
function NewProjectDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const create = useCreateFolder();
  const update = useUpdateProject();
  const knowledge = useKnowledgeStatus().data;
  const folderInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [picked, setPicked] = useState<{ folder: string; use: File[]; skipped: number } | null>(null);
  const [step, setStep] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const knowledgeWhy = !knowledge
    ? null
    : !knowledge.installed
      ? t("knowledge.switchNotInstalled")
      : !knowledge.embed_model
        ? t("knowledge.chooseModelFirst")
        : null;
  const busy = create.isPending || update.isPending || step !== null;

  const submit = async () => {
    if (!name.trim() || busy) return;
    setError(null);
    try {
      const folder = await create.mutateAsync(name.trim());
      const ids: string[] = [];
      if (picked?.use.length) {
        setStep({ done: 0, total: picked.use.length });
        for (const [i, file] of picked.use.entries()) {
          ids.push((await uploadDocument(file, folder.id)).id); // the project's own, not on the Documents page
          setStep({ done: i + 1, total: picked.use.length });
        }
      }
      if (goal.trim() || ids.length) {
        await update.mutateAsync({ id: folder.id, instructions: goal.trim(), ...(ids.length ? { document_ids: ids } : { all_documents: true }) });
      }
      onCreated(folder.id);
      onClose();
    } catch (e) {
      setError(errorMessage(t, e));
      setStep(null);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        title={t("projects.createTitle")}
        className="w-[min(560px,94vw)]"
        footer={
          <>
            <Button disabled={busy} onClick={onClose}>
              {t("common.cancel")}
            </Button>
            <Button variant="primary" disabled={!name.trim() || busy} onClick={() => void submit()}>
              {step ? t("projects.adding", step) : t("projects.create")}
            </Button>
          </>
        }
      >
        <form
          className="grid gap-3 px-[18px] py-3 text-[12.5px]"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <label className="grid gap-1">
            <span className="text-[13px] font-semibold">{t("projects.whatLabel")}</span>
            <Input autoFocus placeholder={t("projects.name")} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-[13px] font-semibold">{t("projects.goalLabel")}</span>
            <Textarea rows={4} placeholder={t("projects.goalPlaceholder")} maxLength={8000} value={goal} onChange={(e) => setGoal(e.target.value)} />
            <span className="text-mute wrap-anywhere">{t("projects.goalHint")}</span>
          </label>
          <div className="grid justify-items-start gap-1">
            <Button type="button" disabled={!!knowledgeWhy || busy} title={knowledgeWhy ?? undefined} onClick={() => folderInput.current?.click()}>
              <FolderPlus aria-hidden className="size-4" />
              {t("projects.useFolder")}
            </Button>
            <input
              ref={folderInput}
              type="file"
              multiple
              className="hidden"
              aria-label={t("projects.useFolder")}
              // the browser's folder picker: it lists the files, the app only gets their content
              {...{ webkitdirectory: "", directory: "" }}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                if (!files.length) return;
                const top = (files[0].webkitRelativePath || files[0].name).split("/")[0];
                setPicked({ folder: top, ...readableFiles(files) });
              }}
            />
            <span className="text-mute wrap-anywhere">
              {knowledgeWhy ??
                (picked
                  ? t("projects.folderPicked", { folder: picked.folder, count: picked.use.length, skipped: picked.skipped })
                  : t("projects.useFolderHint"))}
            </span>
          </div>
          {error && (
            <p role="alert" className="text-rec wrap-anywhere">
              {error}
            </p>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** One project: its instructions, its chats, and a new chat started inside it. */
function ProjectView({ folder, onBack }: { folder: ChatFolder; onBack: () => void }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const selectChat = useUi((s) => s.selectChat);
  const create = useCreateChat();
  const [settings, setSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const chats = (useChats().data ?? []).filter((c) => c.folder_id === folder.id);

  const newChat = () =>
    create.mutate(undefined, {
      onSuccess: async (c) => {
        try {
          // a project with its own documents: its new chats search them
          const docs = !!folder.document_ids?.length;
          await api(`/api/chats/${c.id}`, { method: "PATCH", body: JSON.stringify({ folder_id: folder.id, ...(docs ? { use_knowledge: true } : {}) }) });
          void qc.invalidateQueries({ queryKey: ["chats"] });
          selectChat(c.id);
        } catch (e) {
          setError(errorMessage(t, e));
        }
      },
    });

  return (
    <>
      <button type="button" onClick={onBack} className="flex w-fit items-center gap-1 text-[12.5px] text-mute hover:text-ink">
        <ArrowLeft aria-hidden className="size-4" />
        {t("projects.all")}
      </button>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-xl font-semibold">{folder.name}</h2>
        <Button onClick={() => setSettings(true)}>
          <Settings2 aria-hidden className="size-4" />
          {t("project.open")}
        </Button>
        <Button variant="primary" disabled={create.isPending} onClick={newChat}>
          <Plus aria-hidden className="size-4" />
          {t("projects.newChat")}
        </Button>
      </div>
      <div className="rounded-lg border border-line bg-panel p-3 text-[12.5px]">
        <h3 className="mb-1 font-semibold">{t("project.instructions")}</h3>
        <p className="whitespace-pre-wrap text-mute wrap-anywhere">{folder.instructions?.trim() || t("projects.noInstructions")}</p>
        {folder.root_path && (
          <p className="mt-2 flex items-center gap-1.5 text-mute wrap-anywhere">
            <FolderOpen aria-hidden className="size-4 shrink-0" />
            <span>
              <span className="font-semibold text-ink">{t("project.folder")}:</span> <span className="font-mono">{folder.root_path}</span>
            </span>
          </p>
        )}
      </div>
      {(error || create.isError) && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {error ?? errorMessage(t, create.error)}
        </p>
      )}
      <h3 className="font-semibold">{t("projects.chats", { count: chats.length })}</h3>
      {chats.length === 0 ? (
        <p className="text-mute wrap-anywhere">{t("projects.noChats")}</p>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
          {chats.map((c) => (
            <li key={c.id}>
              <button type="button" onClick={() => selectChat(c.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-acc-soft/60">
                <MessageSquare aria-hidden className="size-4 shrink-0 text-mute" />
                <span className="min-w-0 flex-1 truncate">{c.title || t("chat.untitled")}</span>
                <span className="shrink-0 text-xs text-mute">{formatListDate(c.updated_at, i18n.language)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {settings && <ProjectDialog folder={folder} onClose={() => setSettings(false)} />}
    </>
  );
}
