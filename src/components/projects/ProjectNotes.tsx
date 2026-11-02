// A project's Notes tab, laid out like Notion: a list of pages on the left, the open page across
// the rest with its emoji, a big title and a block editor ("/" for blocks, drag handles, code
// blocks; NoteBlockEditor). A page is saved by itself a moment after the typing stops, as blocks
// and as Markdown (what a project chat reads with "Use project notes" on). Notes stay on this PC.
// The pages can be searched (titles and text); the AI menu (the project's model, only on a click)
// summarizes, continues, improves or translates the selected text, or the whole page.
import { FileText, MoreHorizontal, Plus, Search, SmilePlus, Sparkles, Trash2 } from "lucide-react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type NoteAIAction, type ProjectNote, useCreateNote, useDeleteNote, useNoteAI, useProjectNotes, useSaveNote } from "@/api/folders";
import type { NoteEditorApi } from "@/components/projects/NoteBlockEditor";
import { AVATAR_EMOJIS } from "@/components/ui/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

const SAVE_AFTER_MS = 700; // a pause in typing saves
const NoteBlockEditor = lazy(() => import("@/components/projects/NoteBlockEditor"));

export function ProjectNotes({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const notes = useProjectNotes(projectId);
  const create = useCreateNote();
  const remove = useDeleteNote();
  const [openId, setOpenId] = useState<string | null>(null);
  // a note found by the chat list's search opens here
  const wanted = useUi((s) => s.projectNoteId);
  const [seen, setSeen] = useState(wanted);
  if (wanted !== seen) {
    setSeen(wanted);
    if (wanted) setOpenId(wanted);
  }
  const [query, setQuery] = useState("");
  const all = notes.data ?? [];
  const q = query.trim().toLowerCase();
  const list = q ? all.filter((n) => `${n.title}\n${n.body}`.toLowerCase().includes(q)) : all;
  const open = all.find((n) => n.id === openId) ?? all[0] ?? null;

  const add = () => create.mutate({ projectId, icon: "", title: "", body: "" }, { onSuccess: (n) => setOpenId(n.id) });

  return (
    <div className="grid min-h-0 min-w-0 flex-1 bg-panel lg:grid-cols-[260px_minmax(0,1fr)]">
      {/* the pages, flat like Notion's sidebar */}
      <aside className="grid min-h-0 content-start gap-0.5 overflow-auto border-line bg-panel-2 p-2 text-[13.5px] max-lg:border-b lg:border-r">
        <div className="flex items-center gap-1 px-1.5 pb-1">
          <span className="flex-1 text-[12px] font-semibold text-mute">{t("projectTabs.notes")}</span>
          <button
            type="button"
            aria-label={t("projectNotes.new")}
            title={t("projectNotes.new")}
            disabled={create.isPending}
            onClick={add}
            className="grid size-7 place-items-center rounded-md text-mute hover:bg-acc-soft hover:text-ink"
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
        {all.length > 0 && (
          <div className="relative mb-1">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-mute" />
            <input
              type="search"
              aria-label={t("projectNotes.search")}
              placeholder={t("projectNotes.search")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-md border border-line bg-panel py-1 ps-7 pe-2 text-[13px] outline-none focus:border-acc"
            />
          </div>
        )}
        {q && list.length === 0 && <p className="px-2 py-1 text-[12.5px] text-mute">{t("projectNotes.noMatch")}</p>}
        <ul aria-label={t("projectTabs.notes")} className="grid gap-0.5">
          {list.map((n) => (
            <li
              key={n.id}
              className={cn(
                "group flex items-center rounded-md text-mute hover:bg-acc-soft/60 hover:text-ink",
                open?.id === n.id && "bg-acc-soft font-medium text-ink hover:bg-acc-soft",
              )}
            >
              <button
                type="button"
                aria-current={open?.id === n.id ? "page" : undefined}
                onClick={() => setOpenId(n.id)}
                className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left"
              >
                <span aria-hidden className="grid w-5 shrink-0 place-items-center text-base leading-none">
                  {n.icon || <FileText className="size-4" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{n.title || t("projectNotes.untitled")}</span>
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={t("projectNotes.menuFor", { name: n.title || t("projectNotes.untitled") })}
                  className="me-1 grid size-6 shrink-0 place-items-center rounded text-mute opacity-0 outline-none group-hover:opacity-100 hover:bg-panel hover:text-ink focus-visible:opacity-100 data-[state=open]:opacity-100"
                >
                  <MoreHorizontal aria-hidden className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem
                    danger
                    disabled={remove.isPending}
                    onSelect={() => remove.mutate(n, { onSuccess: () => openId === n.id && setOpenId(null) })}
                  >
                    <span className="flex items-center gap-2">
                      <Trash2 aria-hidden className="size-4" />
                      {t("projectNotes.delete")}
                    </span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={add}
          disabled={create.isPending}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-mute hover:bg-acc-soft/60 hover:text-ink"
        >
          <Plus aria-hidden className="size-4" />
          {t("projectNotes.new")}
        </button>
        {create.isError && <p className="px-2 text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
        {remove.isError && <p className="px-2 text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, remove.error)}</p>}
        {notes.isError && <p className="px-2 text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, notes.error)}</p>}
      </aside>
      {open ? (
        <NotePage key={open.id} note={open} projectId={projectId} />
      ) : (
        <div className="grid place-content-center justify-items-center gap-3 p-8 text-center">
          <span aria-hidden className="grid size-12 place-items-center rounded-full bg-acc-soft text-acc">
            <FileText className="size-6" />
          </span>
          <p className="max-w-xs text-[12.5px] text-mute wrap-anywhere">{notes.isSuccess ? t("projectNotes.hint") : ""}</p>
          {notes.isSuccess && list.length === 0 && <p className="text-[12.5px] text-mute">{t("projectNotes.empty")}</p>}
        </div>
      )}
    </div>
  );
}

const AI_ITEMS: { action: NoteAIAction; target?: string; label: string }[] = [
  { action: "summarize", label: "projectNotes.ai.summarize" },
  { action: "continue", label: "projectNotes.ai.continue" },
  { action: "improve", label: "projectNotes.ai.improve" },
  { action: "translate", target: "lo", label: "projectNotes.ai.toLao" },
  { action: "translate", target: "th", label: "projectNotes.ai.toThai" },
  { action: "translate", target: "en", label: "projectNotes.ai.toEnglish" },
];

function NotePage({ note, projectId }: { note: ProjectNote; projectId: string }) {
  const { t, i18n } = useTranslation();
  const save = useSaveNote();
  const ai = useNoteAI();
  const editor = useRef<NoteEditorApi | null>(null);
  const askAI = (action: NoteAIAction, target?: string) => {
    const text = editor.current?.text() ?? "";
    if (!text.trim()) return;
    ai.mutate({ id: note.id, action, text, target }, { onSuccess: (r) => editor.current?.insert(r.text) });
  };
  const [icon, setIcon] = useState(note.icon ?? "");
  const [title, setTitle] = useState(note.title);
  // what the editor holds: its blocks and their Markdown (null: not changed yet)
  const [content, setContent] = useState<{ doc: string; body: string } | null>(null);
  const changed =
    icon !== (note.icon ?? "") ||
    title !== note.title ||
    (content !== null && (content.body !== note.body || content.doc !== (note.doc ?? "")));

  // saved by itself a moment after the typing stops
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(
      () => save.mutate({ id: note.id, icon, title, body: content?.body ?? note.body, ...(content ? { doc: content.doc } : {}) }),
      SAVE_AFTER_MS,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is a new object each render
  }, [icon, title, content]);

  return (
    <div className="relative min-h-0 min-w-0 overflow-auto">
      {/* top bar: when it was saved, and the AI menu */}
      <div className="sticky top-0 z-10 flex items-center gap-2 bg-panel/90 px-4 py-2 backdrop-blur">
        <span role="status" className="flex-1 text-xs text-mute">
          {save.isPending || changed
            ? t("projectNotes.saving")
            : t("projectNotes.saved", { when: formatDateTime(note.updated_at, i18n.language) })}
        </span>
        {ai.isError && (
          <span role="alert" className="max-w-md truncate text-xs text-rec" title={errorMessage(t, ai.error)}>
            {errorMessage(t, ai.error)}
          </span>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={ai.isPending}
            title={t("projectNotes.ai.hint")}
            className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] text-mute outline-none hover:bg-acc-soft hover:text-ink disabled:opacity-60"
          >
            <Sparkles aria-hidden className="size-4 text-acc" />
            {ai.isPending ? t("projectNotes.ai.writing") : t("projectNotes.ai.menu")}
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {AI_ITEMS.map((x) => (
              <DropdownMenuItem key={x.label} onSelect={() => askAI(x.action, x.target)}>
                {t(x.label)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* the page across the whole width (Notion's "full width") */}
      <article className="grid gap-1 px-[clamp(1rem,6vw,6rem)] pt-6 pb-24">
        {/* the page's emoji: picked from a list, or none */}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("projectNotes.icon")}
            className={cn(
              "ms-[54px] w-fit rounded-lg outline-none hover:bg-acc-soft/60 focus-visible:ring-2 focus-visible:ring-acc",
              icon ? "px-1 text-5xl leading-tight" : "flex items-center gap-1.5 px-2 py-1 text-[12.5px] text-mute",
            )}
          >
            {icon || (
              <>
                <SmilePlus aria-hidden className="size-4" />
                {t("projectNotes.addIcon")}
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-[300px]">
            <div className="grid grid-cols-8 gap-0.5 p-1">
              {AVATAR_EMOJIS.map((e) => (
                <DropdownMenuItem key={e} aria-label={e} className="grid place-items-center px-0 text-xl" onSelect={() => setIcon(e)}>
                  {e}
                </DropdownMenuItem>
              ))}
            </div>
            <DropdownMenuItem disabled={!icon} onSelect={() => setIcon("")}>
              {t("projectNotes.removeIcon")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <input
          aria-label={t("projectNotes.title")}
          placeholder={t("projectNotes.untitled")}
          maxLength={200}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          // lined up with the editor's text (its blocks have room for the + and drag handle)
          className="ms-[54px] w-[calc(100%-54px)] bg-transparent text-[40px] leading-tight font-bold outline-none placeholder:text-mute/40"
        />
        <div className="mt-2">
          <Suspense fallback={<p className="ms-[54px] text-[12.5px] text-mute">{t("common.loading")}</p>}>
            <NoteBlockEditor
              projectId={projectId}
              onReady={(api) => (editor.current = api)}
              doc={note.doc}
              markdown={note.body}
              placeholder={t("projectNotes.bodyPlaceholder")}
              onChange={(doc, body) => setContent({ doc, body })}
            />
          </Suspense>
        </div>
        {save.isError && (
          <p role="alert" className="ms-[54px] text-[12.5px] text-rec wrap-anywhere">
            {errorMessage(t, save.error)}
          </p>
        )}
      </article>
    </div>
  );
}
