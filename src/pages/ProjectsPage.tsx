// Projects (like Claude's): every chat folder as a card. A project keeps its own instructions and
// documents (Phase 11 item 86); opening one lists its chats and starts new chats inside it.
import { ArrowLeft, FolderCog, FolderOpen, MessageSquare, Plus, Search, Settings2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useCreateChat } from "@/api/chats";
import { api, errorMessage } from "@/api/client";
import { type ChatFolder, useCreateFolder, useFolders } from "@/api/folders";
import { ProjectDialog } from "@/components/shell/ProjectDialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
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

function NewProjectDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const create = useCreateFolder();
  const [name, setName] = useState("");
  const submit = () =>
    name.trim() &&
    create.mutate(name.trim(), {
      onSuccess: (f) => {
        onCreated(f.id);
        onClose();
      },
    });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("projects.new")}
        footer={
          <>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <Button variant="primary" disabled={!name.trim() || create.isPending} onClick={submit}>
              {t("projects.create")}
            </Button>
          </>
        }
      >
        <form
          className="grid gap-2 px-[18px] py-3"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Input autoFocus aria-label={t("projects.name")} placeholder={t("projects.name")} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          {create.isError && <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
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
          await api(`/api/chats/${c.id}`, { method: "PATCH", body: JSON.stringify({ folder_id: folder.id }) });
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
