// A project's Notes tab: pages of notes written by the user (a title and Markdown), like a small
// Notion. The list is on the left; the open note on the right is saved by itself while typing.
import { Bold, CheckSquare, Code, Eye, Heading1, Heading2, Italic, List, ListOrdered, Pencil, Plus, Quote, StickyNote, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type ProjectNote, useCreateNote, useDeleteNote, useProjectNotes, useSaveNote } from "@/api/folders";
import { Markdown } from "@/components/chat/Markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDateTime, formatListDate } from "@/lib/format";
import { cn } from "@/lib/utils";

const SAVE_AFTER_MS = 700; // a pause in typing saves

export function ProjectNotes({ projectId }: { projectId: string }) {
  const { t, i18n } = useTranslation();
  const notes = useProjectNotes(projectId);
  const create = useCreateNote();
  const [openId, setOpenId] = useState<string | null>(null);
  const list = notes.data ?? [];
  const open = list.find((n) => n.id === openId) ?? list[0] ?? null;

  const add = () => create.mutate({ projectId, title: "", body: "" }, { onSuccess: (n) => setOpenId(n.id) });

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[260px_minmax(0,1fr)]">
      <Card className="grid gap-2 p-2.5 text-[13px]">
        <Button variant="primary" className="w-full justify-center" disabled={create.isPending} onClick={add}>
          <Plus aria-hidden className="size-4" />
          {t("projectNotes.new")}
        </Button>
        {notes.isSuccess && list.length === 0 && <p className="px-1.5 py-2 text-[12.5px] text-mute wrap-anywhere">{t("projectNotes.empty")}</p>}
        <ul aria-label={t("projectTabs.notes")} className="grid gap-0.5">
          {list.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                aria-current={open?.id === n.id ? "page" : undefined}
                onClick={() => setOpenId(n.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left hover:bg-acc-soft/60",
                  open?.id === n.id && "bg-acc-soft hover:bg-acc-soft",
                )}
              >
                <StickyNote aria-hidden className="size-4 shrink-0 text-mute" />
                <span className="min-w-0 flex-1 truncate">{n.title || t("projectNotes.untitled")}</span>
                <span className="shrink-0 text-[11.5px] text-mute">{formatListDate(n.updated_at, i18n.language)}</span>
              </button>
            </li>
          ))}
        </ul>
        {create.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
      </Card>
      {open ? (
        <NoteEditor key={open.id} note={open} onDeleted={() => setOpenId(null)} />
      ) : (
        <Card className="grid min-h-60 place-content-center justify-items-center gap-3 text-center">
          <span aria-hidden className="grid size-12 place-items-center rounded-full bg-acc-soft text-acc">
            <StickyNote className="size-6" />
          </span>
          <p className="max-w-xs text-[12.5px] text-mute wrap-anywhere">{t("projectNotes.hint")}</p>
        </Card>
      )}
    </div>
  );
}

/** Wrap the selection (or put `before` at the start of each selected line when `line`). */
function format(area: HTMLTextAreaElement, text: string, before: string, after = "", line = false) {
  const { selectionStart: a, selectionEnd: b } = area;
  if (line) {
    const start = text.lastIndexOf("\n", a - 1) + 1;
    const lines = text.slice(start, b).split("\n").map((l) => before + l);
    const next = text.slice(0, start) + lines.join("\n") + text.slice(b);
    return { next, cursor: b + before.length * lines.length };
  }
  const picked = text.slice(a, b);
  return { next: text.slice(0, a) + before + picked + after + text.slice(b), cursor: b + before.length + after.length };
}

const TOOLS = [
  { key: "h1", icon: Heading1, before: "# ", line: true },
  { key: "h2", icon: Heading2, before: "## ", line: true },
  { key: "bold", icon: Bold, before: "**", after: "**" },
  { key: "italic", icon: Italic, before: "_", after: "_" },
  { key: "bullets", icon: List, before: "- ", line: true },
  { key: "numbers", icon: ListOrdered, before: "1. ", line: true },
  { key: "todo", icon: CheckSquare, before: "- [ ] ", line: true },
  { key: "quote", icon: Quote, before: "> ", line: true },
  { key: "code", icon: Code, before: "`", after: "`" },
] as const;

function NoteEditor({ note, onDeleted }: { note: ProjectNote; onDeleted: () => void }) {
  const { t, i18n } = useTranslation();
  const save = useSaveNote();
  const remove = useDeleteNote();
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  // a note with text opens to read; an empty one to write
  const [editing, setEditing] = useState(!note.body.trim());
  const [confirm, setConfirm] = useState(false);
  const area = useRef<HTMLTextAreaElement>(null);
  const changed = title !== note.title || body !== note.body;

  // saved by itself a moment after the typing stops
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(() => save.mutate({ id: note.id, title, body }), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is a new object each render
  }, [title, body]);

  const tool = (before: string, after = "", line = false) => {
    const el = area.current;
    if (!el) return;
    const { next, cursor } = format(el, body, before, after, line);
    setBody(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <Card className="grid min-h-[480px] content-start gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span role="status" className="flex-1 text-xs text-mute">
          {save.isPending || changed
            ? t("projectNotes.saving")
            : t("projectNotes.saved", { when: formatDateTime(note.updated_at, i18n.language) })}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
          {editing ? <Eye aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
          {editing ? t("projectNotes.preview") : t("projectNotes.edit")}
        </Button>
        {confirm ? (
          <>
            <Button size="sm" variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(note, { onSuccess: onDeleted })}>
              {t("projectNotes.deleteYes")}
            </Button>
            <Button size="sm" onClick={() => setConfirm(false)}>
              {t("common.cancel")}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" aria-label={t("projectNotes.delete")} title={t("projectNotes.delete")} onClick={() => setConfirm(true)}>
            <Trash2 aria-hidden className="size-4" />
          </Button>
        )}
      </div>
      <input
        aria-label={t("projectNotes.title")}
        placeholder={t("projectNotes.untitled")}
        maxLength={200}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full bg-transparent text-2xl font-semibold outline-none placeholder:text-mute/60"
      />
      {editing ? (
        <>
          <div role="toolbar" aria-label={t("projectNotes.toolbar")} className="flex flex-wrap gap-0.5 border-b border-line pb-2">
            {TOOLS.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-label={t(`projectNotes.tools.${x.key}`)}
                title={t(`projectNotes.tools.${x.key}`)}
                className="grid size-8 place-items-center rounded-md text-mute hover:bg-acc-soft hover:text-ink"
                onClick={() => tool(x.before, "after" in x ? x.after : "", "line" in x && x.line)}
              >
                <x.icon aria-hidden className="size-4" />
              </button>
            ))}
          </div>
          <textarea
            ref={area}
            aria-label={t("projectNotes.body")}
            placeholder={t("projectNotes.bodyPlaceholder")}
            value={body}
            maxLength={100_000}
            onChange={(e) => setBody(e.target.value)}
            className="min-h-[360px] w-full resize-y bg-transparent text-[14.5px] leading-relaxed outline-none placeholder:text-mute/60"
          />
        </>
      ) : (
        // reading: a click anywhere starts writing
        <div
          role="button"
          tabIndex={0}
          aria-label={t("projectNotes.edit")}
          className="min-h-[360px] cursor-text text-[14.5px] leading-relaxed"
          onClick={() => setEditing(true)}
          onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
        >
          {body.trim() ? <Markdown text={body} /> : <p className="text-mute">{t("projectNotes.bodyPlaceholder")}</p>}
        </div>
      )}
      {(save.isError || remove.isError) && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, save.error ?? remove.error)}
        </p>
      )}
    </Card>
  );
}
