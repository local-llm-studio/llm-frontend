// Projects: a page of their own. Every chat folder is a project card; one project opens on four
// tabs: an overview (its summary, instructions, newest chats and own memories), its chats (they
// open here, beside the project's chat list; the Chats page does not list them), its files (the
// documents its chats search and its folder on this PC) and its settings (name, instructions, what
// its new chats start with, delete).
import { ArrowLeft, Briefcase, FileText, FolderOpen, Link2, MessageSquare, Pencil, Plus, Search, Share2, Sparkles, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useModels } from "@/api/chats";
import { errorMessage } from "@/api/client";
import {
  type ChatFolder,
  type ProjectDefaults,
  useCreateFolder,
  useDeleteFolder,
  useFolders,
  useNewChat,
  useSummarizeProject,
  useUpdateProject,
} from "@/api/folders";
import { useDocuments } from "@/api/knowledge";
import { useMyAIs } from "@/api/myai";
import type { ChatSummary, ProviderName } from "@/api/types";
import { Markdown } from "@/components/chat/Markdown";
import { FolderPicker } from "@/components/shell/FolderPicker";
import { Avatar, AvatarPicker } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Pager, usePage } from "@/components/ui/Pager";
import { formatDateTime, formatListDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ProjectNotes } from "@/components/projects/ProjectNotes";
import { ProjectTasks } from "@/components/projects/ProjectTasks";
import { ChatPage } from "@/pages/ChatPage";
import { ProjectMemories } from "@/pages/MemoryPage";
import { type ProjectTab, useUi } from "@/stores/ui";

const TABS: ProjectTab[] = ["overview", "chats", "notes", "files", "tasks", "settings"];
const RECENT = 5; // chats on the overview
const MAX_LINKS = 5; // linked projects of one project (the backend checks it on both sides)

export function ProjectsPage() {
  const { t, i18n } = useTranslation();
  const folders = useFolders();
  const chats = useChats().data ?? [];
  const openId = useUi((s) => s.projectId);
  const setOpenId = (id: string | null) => useUi.getState().openProject(id);
  const [query, setQuery] = useState("");
  const [naming, setNaming] = useState(false);

  const list = folders.data ?? [];
  const open = list.find((f) => f.id === openId);
  const q = query.trim().toLowerCase();
  const shown = list.filter((f) => !q || `${f.name} ${f.instructions ?? ""}`.toLowerCase().includes(q));
  const page = usePage(shown, q);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      {open ? (
        <ProjectView key={open.id} folder={open} onBack={() => setOpenId(null)} />
      ) : (
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1040px] grid-cols-[minmax(0,1fr)] gap-3">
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
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {page.items.map((f) => {
                  const own = chats.filter((c) => c.folder_id === f.id);
                  const last = own.reduce<string | null>((a, c) => (!a || c.updated_at > a ? c.updated_at : a), null);
                  return (
                    <li key={f.id}>
                      <button
                        type="button"
                        onClick={() => setOpenId(f.id)}
                        className="flex h-full w-full flex-col gap-2 rounded-xl border border-line bg-panel p-3.5 text-left shadow-card transition-colors hover:border-acc"
                      >
                        <span className="flex items-center gap-2.5">
                          <Avatar name={f.name} icon={f.icon} className="size-9 text-base" />
                          <span className="grid min-w-0 flex-1">
                            <span className="truncate font-semibold">{f.name}</span>
                            {f.role && <span className="truncate text-xs text-acc">{f.role}</span>}
                          </span>
                        </span>
                        <span className="line-clamp-2 text-[12.5px] text-mute wrap-anywhere">
                          {f.instructions?.trim() || t("projects.noInstructions")}
                        </span>
                        {/* linked projects: what this one shares with */}
                        {!!f.links?.length && (
                          <span className="flex min-w-0 items-center gap-1.5 text-xs text-acc" title={t("projectLinks.hint")}>
                            <Share2 aria-hidden className="size-3.5 shrink-0" />
                            <span className="truncate">
                              {t("projectLinks.card", {
                                names: list.filter((o) => f.links?.includes(o.id)).map((o) => (o.icon ? `${o.icon} ${o.name}` : o.name)).join(", "),
                              })}
                            </span>
                          </span>
                        )}
                        <span className="mt-auto text-xs text-mute">
                          {t("projects.chats", { count: own.length })}
                          {last && ` · ${formatListDate(last, i18n.language)}`}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <Pager {...page.pager} />
            </>
        </div>
      </div>
      )}
      {naming && <NewProjectDialog onClose={() => setNaming(false)} onCreated={(id) => setOpenId(id)} />}
    </section>
  );
}

/** "Create a project": a name, what it is for (the project's instructions), and
 * optionally a folder on this PC that the project works in: its chats can read, search and (with
 * your OK) change everything in it, with Agent mode on (threat model T-20). Nothing is copied. */
function NewProjectDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const create = useCreateFolder();
  const update = useUpdateProject();
  const remove = useDeleteFolder();
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [root, setRoot] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = create.isPending || update.isPending;

  const submit = async () => {
    if (!name.trim() || busy) return;
    setError(null);
    const folder = await create.mutateAsync(name.trim()).catch((e) => (setError(errorMessage(t, e)), null));
    if (!folder) return;
    try {
      if (goal.trim() || root.trim()) {
        await update.mutateAsync({ id: folder.id, instructions: goal.trim(), all_documents: true, ...(root.trim() ? { root_path: root.trim() } : {}) });
      }
      onCreated(folder.id);
      onClose();
    } catch (e) {
      // the folder was refused (not on this PC, a drive root, protected): no half-made project
      remove.mutate(folder.id);
      setError(errorMessage(t, e));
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
              {t("projects.create")}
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
          <div className="grid gap-1">
            <span className="text-[13px] font-semibold">{t("projects.folderLabel")}</span>
            <FolderPicker value={root} onChange={setRoot} disabled={busy} />
            <span className="text-mute wrap-anywhere">{t("projects.folderHint")}</span>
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

/** One project on four tabs (all kept mounted; the hidden ones keep what is typed in them). */
function ProjectView({ folder, onBack }: { folder: ChatFolder; onBack: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateProject();
  const tab = useUi((s) => s.projectTab);
  const setTab = useUi((s) => s.setProjectTab);
  const chats = (useChats().data ?? []).filter((c) => c.folder_id === folder.id);
  const open = (id: string) => useUi.getState().openProjectChat(folder.id, id);

  return (
    <>
      <div className="border-b border-line bg-panel px-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("projects.all")}
            title={t("projects.all")}
            className="grid size-8 place-items-center rounded-lg text-mute hover:bg-acc-soft hover:text-ink"
          >
            <ArrowLeft aria-hidden className="size-4" />
          </button>
          <AvatarPicker name={folder.name} icon={folder.icon} size="sm" onPick={(icon) => update.mutate({ id: folder.id, icon })} />
          <h2 className="min-w-0 max-w-72 truncate text-base font-semibold">{folder.name}</h2>
          {update.isError && (
            <span role="alert" className="text-[12.5px] text-rec wrap-anywhere">
              {errorMessage(t, update.error)}
            </span>
          )}
          <div role="tablist" aria-label={t("projectTabs.label")} className="ms-3 flex flex-wrap gap-1 self-end">
            {TABS.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                className={cn(
                  "-mb-px border-b-2 px-3.5 py-2.5 text-[14.5px]",
                  tab === k ? "border-acc font-semibold text-ink" : "border-transparent text-mute hover:text-ink",
                )}
                onClick={() => setTab(k)}
              >
                {k === "chats" ? t("projects.chats", { count: chats.length }) : t(`projectTabs.${k}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div role="tabpanel" className={cn("flex min-h-0 flex-1", tab !== "chats" && "hidden")}>
        <ChatsTab folderId={folder.id} chats={chats} onOpen={open} />
      </div>
      <div role="tabpanel" className={cn("flex min-h-0 flex-1", tab !== "notes" && "hidden")}>
        <ProjectNotes projectId={folder.id} />
      </div>
      <div className={cn("min-h-0 flex-1 overflow-auto px-6 py-5", (tab === "chats" || tab === "notes" || tab === "tasks") && "hidden")}>
        <div className="mx-auto grid max-w-[1040px] grid-cols-[minmax(0,1fr)] gap-3">
          <div role="tabpanel" className={cn("grid gap-3", tab !== "overview" && "hidden")}>
            <Overview folder={folder} chats={chats} onTab={setTab} onOpen={open} />
          </div>
          <div role="tabpanel" className={cn("grid gap-3", tab !== "files" && "hidden")}>
            <FilesTab folder={folder} />
          </div>
          <div role="tabpanel" className={cn("grid gap-3", tab !== "settings" && "hidden")}>
            <SettingsTab folder={folder} onDeleted={onBack} />
          </div>
        </div>
      </div>
      {/* the tasks across the whole width, like the notes: the list on the left, the open task on the right */}
      <div role="tabpanel" className={cn("flex min-h-0 flex-1", tab !== "tasks" && "hidden")}>
        <ProjectTasks folder={folder} />
      </div>
    </>
  );
}

type ChatRow = ChatSummary;

function ChatList({ chats, onOpen }: { chats: ChatRow[]; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  return (
    <ul className="divide-y divide-line rounded-lg border border-line bg-panel">
      {chats.map((c) => (
        <li key={c.id}>
          <button type="button" onClick={() => onOpen(c.id)} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-acc-soft/60">
            <MessageSquare aria-hidden className="size-4 shrink-0 text-mute" />
            <span className="min-w-0 flex-1 truncate">{c.title || t("chat.untitled")}</span>
            <span className="shrink-0 text-xs text-mute">{formatListDate(c.updated_at, i18n.language)}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The project at a glance: its summary (on a click), instructions, newest chats and own memories. */
function Overview(p: { folder: ChatFolder; chats: ChatRow[]; onTab: (t: ProjectTab) => void; onOpen: (id: string) => void }) {
  const { folder, chats, onTab } = p;
  const { t, i18n } = useTranslation();
  const summarize = useSummarizeProject();
  const recent = [...chats].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1)).slice(0, RECENT);
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div className="grid gap-3">
        <Card className="grid gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="mb-0 flex flex-1 items-center gap-1.5">
              <Sparkles aria-hidden className="size-4 text-acc" />
              {t("projectSummary.title")}
            </CardTitle>
            <Button
              size="sm"
              variant={folder.summary ? "default" : "primary"}
              disabled={summarize.isPending || chats.length === 0}
              onClick={() => summarize.mutate({ id: folder.id, lang: i18n.language })}
            >
              {summarize.isPending ? t("projectSummary.making") : folder.summary ? t("projectSummary.again") : t("projectSummary.make")}
            </Button>
          </div>
          {folder.summary ? (
            <>
              <Markdown text={folder.summary} />
              {folder.summary_at && (
                <span className="text-xs text-mute">{t("projectSummary.when", { when: formatDateTime(folder.summary_at, i18n.language) })}</span>
              )}
            </>
          ) : (
            <p className="text-[12.5px] text-mute wrap-anywhere">{t(chats.length ? "projectSummary.hint" : "projectSummary.noChats")}</p>
          )}
          {summarize.isError && (
            <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
              {errorMessage(t, summarize.error)}
            </p>
          )}
        </Card>
        <Card className="grid gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="mb-0 flex-1">{t("project.instructions")}</CardTitle>
            <Button size="sm" variant="ghost" onClick={() => onTab("settings")}>
              {t("projectTabs.edit")}
            </Button>
          </div>
          <p className="flex items-start gap-1.5 text-[12.5px] wrap-anywhere">
            <Briefcase aria-hidden className="mt-0.5 size-4 shrink-0 text-acc" />
            <span>
              <span className="font-semibold">{t("projectRole.label")}:</span>{" "}
              <span className={folder.role ? "" : "text-mute"}>{folder.role || t("projectRole.none")}</span>
            </span>
          </p>
          <p className="whitespace-pre-wrap text-[12.5px] text-mute wrap-anywhere">{folder.instructions?.trim() || t("projects.noInstructions")}</p>
          {folder.root_path && (
            <p className="flex items-center gap-1.5 text-[12.5px] text-mute wrap-anywhere">
              <FolderOpen aria-hidden className="size-4 shrink-0" />
              <span>
                <span className="font-semibold text-ink">{t("project.folder")}:</span> <span className="font-mono">{folder.root_path}</span>
              </span>
            </p>
          )}
        </Card>
        <LinkedProjects folder={folder} />
      </div>
      <div className="grid gap-3">
        <Card className="grid gap-2 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="mb-0 flex-1">{t("projectTabs.recent")}</CardTitle>
            {chats.length > RECENT && (
              <Button size="sm" variant="ghost" onClick={() => onTab("chats")}>
                {t("projectTabs.allChats", { count: chats.length })}
              </Button>
            )}
          </div>
          {recent.length ? <ChatList chats={recent} onOpen={p.onOpen} /> : <p className="text-[12.5px] text-mute wrap-anywhere">{t("projects.noChats")}</p>}
        </Card>
        <Card className="grid gap-2 text-[13px]">
          <CardTitle className="mb-0">{t("projectTabs.memory")}</CardTitle>
          <ProjectMemories projectId={folder.id} />
        </Card>
      </div>
    </div>
  );
}

/** Projects linked to this one (both ways): open one, unlink it, or link another. */
function LinkedProjects({ folder }: { folder: ChatFolder }) {
  const { t } = useTranslation();
  const all = useFolders().data ?? [];
  const update = useUpdateProject();
  const ids = folder.links ?? [];
  const linked = all.filter((f) => ids.includes(f.id));
  const others = all.filter((f) => f.id !== folder.id && !ids.includes(f.id));
  const save = (links: string[]) => update.mutate({ id: folder.id, links });
  return (
    <Card className="grid gap-2 text-[13px]">
      <CardTitle className="mb-0 flex items-center gap-1.5">
        <Link2 aria-hidden className="size-4 text-acc" />
        {t("projectLinks.title")}
        <span className="text-xs font-normal text-mute">{t("projectLinks.count", { count: ids.length, max: MAX_LINKS })}</span>
      </CardTitle>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("projectLinks.hint")}</p>
      {linked.length > 0 ? (
        <ul className="grid gap-2">
          {linked.map((f) => (
            <LinkedRow key={f.id} other={f} onUnlink={() => save(ids.filter((i) => i !== f.id))} />
          ))}
        </ul>
      ) : (
        <p className="text-[12.5px] text-mute">{t("projectLinks.none")}</p>
      )}
      {ids.length >= MAX_LINKS ? (
        <p className="text-[12.5px] text-mute wrap-anywhere">{t("projectLinks.full", { max: MAX_LINKS })}</p>
      ) : others.length > 0 && (
        <Select
          className="max-w-64"
          aria-label={t("projectLinks.add")}
          value=""
          disabled={update.isPending}
          onChange={(e) => e.target.value && save([...ids, e.target.value])}
        >
          <option value="">{t("projectLinks.add")}</option>
          {others.map((f) => {
            // a link counts on both sides: a project that has its 5 cannot take another
            const full = (f.links?.length ?? 0) >= MAX_LINKS;
            return (
              <option key={f.id} value={f.id} disabled={full}>
                {f.icon ? `${f.icon} ${f.name}` : f.name}
                {full ? ` (${t("projectLinks.otherFull", { max: MAX_LINKS })})` : ""}
              </option>
            );
          })}
        </Select>
      )}
      {update.isError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </p>
      )}
    </Card>
  );
}

/** A linked project: open it, give it its part of the work from here, or unlink it. */
function LinkedRow({ other, onUnlink }: { other: ChatFolder; onUnlink: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateProject();
  const [role, setRole] = useState<string | null>(null);
  const save = () => role !== null && update.mutate({ id: other.id, role: role.trim() }, { onSuccess: () => setRole(null) });
  return (
    <li className="grid gap-1.5 rounded-lg border border-line bg-panel-2 p-2.5">
      <div className="flex items-center gap-2">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-2 hover:text-acc" onClick={() => useUi.getState().openProject(other.id)}>
          <Avatar name={other.name} icon={other.icon} className="size-7 rounded-full text-xs" />
          <span className="truncate font-semibold">{other.name}</span>
        </button>
        {role === null && (
          <Button size="sm" variant="ghost" aria-label={t("projectRole.setFor", { name: other.name })} title={t("projectRole.setFor", { name: other.name })} onClick={() => setRole(other.role ?? "")}>
            <Pencil aria-hidden className="size-3.5" />
          </Button>
        )}
        <button
          type="button"
          aria-label={t("projectLinks.remove", { name: other.name })}
          title={t("projectLinks.remove", { name: other.name })}
          className="grid size-6 place-items-center rounded-full text-mute hover:bg-rec/15 hover:text-rec"
          onClick={onUnlink}
        >
          <X aria-hidden className="size-3.5" />
        </button>
      </div>
      {role === null ? (
        <p className="flex items-start gap-1.5 text-[12.5px] wrap-anywhere">
          <Briefcase aria-hidden className="mt-0.5 size-3.5 shrink-0 text-acc" />
          <span className={other.role ? "" : "text-mute"}>{other.role || t("projectRole.none")}</span>
        </p>
      ) : (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <Input
            autoFocus
            className="min-w-48 flex-1"
            maxLength={500}
            aria-label={t("projectRole.setFor", { name: other.name })}
            placeholder={t("projectRole.placeholder")}
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
          <Button size="sm" type="submit" variant="primary" disabled={update.isPending}>
            {t("common.save")}
          </Button>
          <Button size="sm" onClick={() => setRole(null)}>
            {t("common.cancel")}
          </Button>
        </form>
      )}
      {update.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, update.error)}</p>}
    </li>
  );
}

/** Its chats: the list (searchable by title) on the left, the open chat beside it. */
function ChatsTab({ folderId, chats, onOpen }: { folderId: string; chats: ChatRow[]; onOpen: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const openId = useUi((s) => s.projectChatId);
  const newChat = useNewChat();
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = [...chats]
    .sort((a, b) => ((a.last_message_at ?? a.updated_at) < (b.last_message_at ?? b.updated_at) ? 1 : -1))
    .filter((c) => !q || (c.title || "").toLowerCase().includes(q));
  return (
    <>
      <aside className="grid w-72 shrink-0 grid-rows-[auto_minmax(0,1fr)] border-r border-line bg-panel max-[899px]:hidden">
        <div className="grid gap-2 p-2.5">
          <Button variant="primary" className="w-full justify-center" disabled={newChat.pending} onClick={() => newChat.start(folderId, onOpen)}>
            <Plus aria-hidden className="size-4" />
            {t("projects.newChat")}
          </Button>
          {!!newChat.error && (
            <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
              {errorMessage(t, newChat.error)}
            </p>
          )}
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-mute" />
            <Input
              type="search"
              className="w-full pl-8"
              aria-label={t("projectTabs.searchChats")}
              placeholder={t("projectTabs.searchChats")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
        <ul aria-label={t("projects.chats", { count: chats.length })} className="min-h-0 overflow-auto px-2 pb-2">
          {chats.length === 0 && <li className="px-1.5 py-2 text-[12.5px] text-mute wrap-anywhere">{t("projects.noChats")}</li>}
          {chats.length > 0 && shown.length === 0 && <li className="px-1.5 py-2 text-[12.5px] text-mute">{t("projectTabs.noChatMatch")}</li>}
          {shown.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                aria-current={c.id === openId ? "page" : undefined}
                onClick={() => onOpen(c.id)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2.5 text-left text-[14.5px] hover:bg-acc-soft/60",
                  c.id === openId && "bg-acc-soft hover:bg-acc-soft",
                )}
              >
                <MessageSquare aria-hidden className="size-[18px] shrink-0 text-mute" />
                <span className="min-w-0 flex-1 truncate">{c.title || t("chat.untitled")}</span>
                <span className="shrink-0 text-[12px] text-mute">{formatListDate(c.last_message_at ?? c.updated_at, i18n.language)}</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>
      {openId && chats.some((c) => c.id === openId) ? (
        <ChatPage key={`${folderId}-${openId}`} />
      ) : (
        <div className="m-auto grid max-w-xs justify-items-center gap-3 p-6 text-center">
          <span aria-hidden className="grid size-12 place-items-center rounded-full bg-acc-soft text-acc">
            <MessageSquare className="size-6" />
          </span>
          <p className="text-[12.5px] text-mute wrap-anywhere">{t(chats.length ? "projectTabs.pickChat" : "projects.noChats")}</p>
        </div>
      )}
    </>
  );
}

/** The documents its chats search, and its folder on this PC (Agent mode, threat model T-20). */
function FilesTab({ folder }: { folder: ChatFolder }) {
  const { t } = useTranslation();
  const listed = useDocuments(true, folder.id).data;
  const docs = Array.isArray(listed) ? listed : [];
  const update = useUpdateProject();
  const [all, setAll] = useState(folder.document_ids == null);
  const [chosen, setChosen] = useState<string[]>(folder.document_ids ?? []);
  const [root, setRoot] = useState(folder.root_path ?? "");
  const save = () =>
    update.mutate({
      id: folder.id,
      ...(all ? { all_documents: true } : { document_ids: chosen }),
      ...(root.trim() !== (folder.root_path ?? "") ? { root_path: root.trim() } : {}),
    });
  return (
    <Card className="grid gap-3 text-[12.5px]">
      <fieldset className="grid gap-1">
        <legend className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold">
          <FileText aria-hidden className="size-4 text-acc" />
          {t("project.documents")}
        </legend>
        <label className="flex items-center gap-2">
          <input type="radio" name={`docs-${folder.id}`} checked={all} onChange={() => setAll(true)} />
          {t("project.allDocuments")}
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name={`docs-${folder.id}`} checked={!all} onChange={() => setAll(false)} />
          {t("project.someDocuments")}
        </label>
        {!all && (
          <div className="ml-6 grid max-h-56 gap-1 overflow-auto">
            {docs.length === 0 && <span className="text-mute">{t("project.noDocuments")}</span>}
            {docs.map((d) => (
              <label key={d.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={chosen.includes(d.id)}
                  onChange={(e) => setChosen(e.target.checked ? [...chosen, d.id] : chosen.filter((x) => x !== d.id))}
                />
                <span className="wrap-anywhere">{d.name}</span>
              </label>
            ))}
          </div>
        )}
        <span className="text-mute wrap-anywhere">{t("project.documentsHint")}</span>
      </fieldset>
      {/* T-20: a live folder for Agent mode, checked like the Agent's allowed folders */}
      <div className="grid gap-1 border-t border-line pt-3">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
          <FolderOpen aria-hidden className="size-4 text-acc" />
          {t("project.folder")}
        </span>
        <FolderPicker value={root} onChange={setRoot} disabled={update.isPending} />
        <span className="text-mute wrap-anywhere">{t("project.folderHint")}</span>
      </div>
      <SaveRow pending={update.isPending} done={update.isSuccess} error={update.isError ? errorMessage(t, update.error) : null} onSave={save} />
    </Card>
  );
}

/** Its name, instructions, and what its new chats start with (a model, or one of My AIs). */
function SettingsTab({ folder, onDeleted }: { folder: ChatFolder; onDeleted: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateProject();
  const remove = useDeleteFolder();
  const [deleting, setDeleting] = useState(false);
  const ais = useMyAIs().data?.items ?? [];
  const [name, setName] = useState(folder.name);
  const [instructions, setInstructions] = useState(folder.instructions ?? "");
  const [role, setRole] = useState(folder.role ?? "");
  const d0 = folder.defaults ?? {};
  const [kind, setKind] = useState<"" | ProviderName | "myai">(d0.ai_id ? "myai" : ((d0.provider as ProviderName) ?? ""));
  const [model, setModel] = useState(d0.ai_id ?? d0.model ?? "");
  const models = useModels(kind && kind !== "myai" ? kind : null).data ?? [];
  const defaults: ProjectDefaults = kind === "myai" ? (model ? { ai_id: model } : {}) : kind && model ? { provider: kind, model } : {};
  const save = () => update.mutate({ id: folder.id, name: name.trim(), role: role.trim(), instructions, defaults });
  return (
    <Card className="grid gap-3 text-[12.5px]">
      <label className="grid gap-1">
        <span className="text-[13px] font-semibold">{t("projects.name")}</span>
        <Input className="max-w-md" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="grid gap-1">
        <span className="text-[13px] font-semibold">{t("projectRole.label")}</span>
        <Input maxLength={500} placeholder={t("projectRole.placeholder")} value={role} onChange={(e) => setRole(e.target.value)} />
        <span className="text-mute wrap-anywhere">{t("projectRole.hint")}</span>
      </label>
      <label className="grid gap-1">
        <span className="text-[13px] font-semibold">{t("project.instructions")}</span>
        <Textarea
          rows={6}
          maxLength={4000}
          placeholder={t("project.instructionsPlaceholder")}
          value={instructions}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </label>
      <div className="grid gap-1 border-t border-line pt-3">
        <span className="text-[13px] font-semibold">{t("projectDefaults.title")}</span>
        <div className="flex flex-wrap gap-2">
          <Select
            aria-label={t("projectDefaults.source")}
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as typeof kind);
              setModel("");
            }}
          >
            <option value="">{t("projectDefaults.none")}</option>
            <option value="ollama">{t("providers.ollama")}</option>
            <option value="lmstudio">{t("providers.lmstudio")}</option>
            <option value="myai">{t("providers.myai")}</option>
          </Select>
          {kind && (
            <Select className="min-w-56" aria-label={t("projectDefaults.model")} value={model} onChange={(e) => setModel(e.target.value)}>
              <option value="">{t("panel.selectModel")}</option>
              {kind === "myai"
                ? ais.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.icon ? `${a.icon} ${a.name}` : a.name}
                    </option>
                  ))
                : // a saved model that is not installed any more stays in the list
                  [...new Set([...(model ? [model] : []), ...models.map((m) => m.name)])].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
            </Select>
          )}
        </div>
        <span className="text-mute wrap-anywhere">{t("projectDefaults.hint")}</span>
      </div>
      <SaveRow
        pending={update.isPending}
        done={update.isSuccess}
        disabled={!name.trim()}
        error={update.isError ? errorMessage(t, update.error) : null}
        onSave={save}
      />
      <div className="grid gap-2 border-t border-line pt-3">
        <span className="text-mute wrap-anywhere">{t("projects.deleteHint")}</span>
        <div className="flex flex-wrap gap-2">
          {deleting ? (
            <>
              <Button variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(folder.id, { onSuccess: onDeleted })}>
                {t("projects.deleteYes", { name: folder.name })}
              </Button>
              <Button onClick={() => setDeleting(false)}>{t("common.cancel")}</Button>
            </>
          ) : (
            <Button variant="danger" onClick={() => setDeleting(true)}>
              {t("projects.delete")}
            </Button>
          )}
        </div>
        {remove.isError && <span role="alert" className="text-rec wrap-anywhere">{errorMessage(t, remove.error)}</span>}
      </div>
    </Card>
  );
}

function SaveRow(p: { pending: boolean; done: boolean; disabled?: boolean; error: string | null; onSave: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
      <Button variant="primary" disabled={p.pending || p.disabled} onClick={p.onSave}>
        {t("common.save")}
      </Button>
      {p.done && !p.pending && <span className="text-ok">{t("projectTabs.saved")}</span>}
      {p.error && (
        <span role="alert" className="text-rec wrap-anywhere">
          {p.error}
        </span>
      )}
    </div>
  );
}
