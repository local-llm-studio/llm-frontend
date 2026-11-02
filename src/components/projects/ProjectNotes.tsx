// A project's Notes tab, laid out like Notion: a list of pages on the left, the open page wide on
// the right with its emoji and a big title. The text is Markdown: shown formatted, and written on
// a click; typing "/" at the start of a line offers blocks (headings, lists, to-dos, quotes, code).
// A page is saved by itself a moment after the typing stops. Notes stay on this PC; a project chat
// reads them only with "Use notes" on (its + menu).
import {
  Bold,
  CheckSquare,
  Code,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  MoreHorizontal,
  Plus,
  Quote,
  SmilePlus,
  Trash2,
} from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type ProjectNote, useCreateNote, useDeleteNote, useProjectNotes, useSaveNote } from "@/api/folders";
import { Markdown } from "@/components/chat/Markdown";
import { AVATAR_EMOJIS } from "@/components/ui/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

const SAVE_AFTER_MS = 700; // a pause in typing saves
const LINE_PX = 26; // the text's line height (for placing the "/" menu)

export function ProjectNotes({ projectId }: { projectId: string }) {
  const { t } = useTranslation();
  const notes = useProjectNotes(projectId);
  const create = useCreateNote();
  const [openId, setOpenId] = useState<string | null>(null);
  const list = notes.data ?? [];
  const open = list.find((n) => n.id === openId) ?? list[0] ?? null;

  const add = () => create.mutate({ projectId, icon: "", title: "", body: "" }, { onSuccess: (n) => setOpenId(n.id) });

  return (
    <div className="grid min-h-[560px] overflow-hidden rounded-xl border border-line bg-panel lg:grid-cols-[250px_minmax(0,1fr)]">
      {/* the pages, flat like Notion's sidebar */}
      <aside className="grid content-start gap-0.5 border-line bg-panel-2 p-2 text-[13.5px] max-lg:border-b lg:border-r">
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
        <ul aria-label={t("projectTabs.notes")} className="grid gap-0.5">
          {list.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                aria-current={open?.id === n.id ? "page" : undefined}
                onClick={() => setOpenId(n.id)}
                className={cn(
                  "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-mute hover:bg-acc-soft/60 hover:text-ink",
                  open?.id === n.id && "bg-acc-soft font-medium text-ink",
                )}
              >
                <span aria-hidden className="grid w-5 shrink-0 place-items-center text-base leading-none">
                  {n.icon || <FileText className="size-4" />}
                </span>
                <span className="min-w-0 flex-1 truncate">{n.title || t("projectNotes.untitled")}</span>
              </button>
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
        {notes.isError && <p className="px-2 text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, notes.error)}</p>}
      </aside>
      {open ? (
        <NotePage key={open.id} note={open} onDeleted={() => setOpenId(null)} />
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
  { key: "bold", icon: Bold, before: "**", after: "**" },
  { key: "italic", icon: Italic, before: "_", after: "_" },
  { key: "code", icon: Code, before: "`", after: "`" },
  { key: "todo", icon: CheckSquare, before: "- [ ] ", line: true },
] as const;

// the blocks "/" offers: what each puts at the start of the line
const BLOCKS = [
  { key: "h1", icon: Heading1, prefix: "# " },
  { key: "h2", icon: Heading2, prefix: "## " },
  { key: "h3", icon: Heading3, prefix: "### " },
  { key: "todo", icon: CheckSquare, prefix: "- [ ] " },
  { key: "bullets", icon: List, prefix: "- " },
  { key: "numbers", icon: ListOrdered, prefix: "1. " },
  { key: "quote", icon: Quote, prefix: "> " },
  { key: "codeBlock", icon: Code, prefix: "```\n", suffix: "\n```" },
] as const;

/** "/" typed at the start of a line (and what follows it): the block menu is open. */
function slashAt(text: string, caret: number): { start: number; query: string; line: number } | null {
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const typed = text.slice(lineStart, caret);
  if (!/^\/[\p{L}\d]*$/u.test(typed)) return null;
  return { start: lineStart, query: typed.slice(1).toLowerCase(), line: text.slice(0, lineStart).split("\n").length - 1 };
}

function NotePage({ note, onDeleted }: { note: ProjectNote; onDeleted: () => void }) {
  const { t, i18n } = useTranslation();
  const save = useSaveNote();
  const remove = useDeleteNote();
  const [icon, setIcon] = useState(note.icon ?? "");
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  // a page with text opens to read; an empty one to write
  const [editing, setEditing] = useState(!note.body.trim());
  const [slash, setSlash] = useState<{ start: number; query: string; line: number } | null>(null);
  const [pick, setPick] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const changed = icon !== (note.icon ?? "") || title !== note.title || body !== note.body;

  // saved by itself a moment after the typing stops
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(() => save.mutate({ id: note.id, icon, title, body }), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is a new object each render
  }, [icon, title, body]);

  // the text area grows with its text, like a page
  useLayoutEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 320)}px`;
  }, [body, editing]);

  const blocks = BLOCKS.filter((b) => !slash?.query || t(`projectNotes.blocks.${b.key}`).toLowerCase().includes(slash.query) || b.key.includes(slash.query));

  const put = (next: string, cursor: number) => {
    setBody(next);
    requestAnimationFrame(() => {
      const el = area.current;
      el?.focus();
      el?.setSelectionRange(cursor, cursor);
    });
  };
  const tool = (before: string, after = "", line = false) => {
    if (!area.current) return;
    const { next, cursor } = format(area.current, body, before, after, line);
    put(next, cursor);
  };
  const block = (b: (typeof BLOCKS)[number]) => {
    if (!slash || !area.current) return;
    const end = area.current.selectionStart;
    const suffix = "suffix" in b ? b.suffix : "";
    const next = body.slice(0, slash.start) + b.prefix + suffix + body.slice(end);
    setSlash(null);
    put(next, slash.start + b.prefix.length);
  };

  return (
    <div className="relative min-w-0 overflow-auto">
      {/* top bar: when it was saved, and the page's menu */}
      <div className="sticky top-0 z-10 flex items-center gap-1 bg-panel/90 px-4 py-2 backdrop-blur">
        <span role="status" className="flex-1 text-xs text-mute">
          {save.isPending || changed
            ? t("projectNotes.saving")
            : t("projectNotes.saved", { when: formatDateTime(note.updated_at, i18n.language) })}
        </span>
        {editing && (
          <div role="toolbar" aria-label={t("projectNotes.toolbar")} className="flex gap-0.5">
            {TOOLS.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-label={t(`projectNotes.tools.${x.key}`)}
                title={t(`projectNotes.tools.${x.key}`)}
                className="grid size-7 place-items-center rounded-md text-mute hover:bg-acc-soft hover:text-ink"
                onMouseDown={(e) => e.preventDefault()} // keep the text's selection
                onClick={() => tool(x.before, "after" in x ? x.after : "", "line" in x && x.line)}
              >
                <x.icon aria-hidden className="size-4" />
              </button>
            ))}
          </div>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("projectNotes.menu")}
            className="grid size-7 place-items-center rounded-md text-mute outline-none hover:bg-acc-soft hover:text-ink"
          >
            <MoreHorizontal aria-hidden className="size-4" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem danger disabled={remove.isPending} onSelect={() => remove.mutate(note, { onSuccess: onDeleted })}>
              <span className="flex items-center gap-2">
                <Trash2 aria-hidden className="size-4" />
                {t("projectNotes.delete")}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <article className="mx-auto grid max-w-[760px] gap-1 px-8 pt-6 pb-16 max-sm:px-4">
        {/* the page's emoji: picked from a list, or none */}
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label={t("projectNotes.icon")}
            className={cn(
              "w-fit rounded-lg outline-none hover:bg-acc-soft/60 focus-visible:ring-2 focus-visible:ring-acc",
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
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              setEditing(true);
              requestAnimationFrame(() => area.current?.focus());
            }
          }}
          className="w-full bg-transparent text-[38px] leading-tight font-bold outline-none placeholder:text-mute/40"
        />
        {editing ? (
          <div className="relative mt-3">
            <textarea
              ref={area}
              aria-label={t("projectNotes.body")}
              placeholder={t("projectNotes.bodyPlaceholder")}
              value={body}
              maxLength={100_000}
              style={{ lineHeight: `${LINE_PX}px` }}
              onChange={(e) => {
                setBody(e.target.value);
                const at = slashAt(e.target.value, e.target.selectionStart);
                setSlash(at);
                setPick(0);
              }}
              onKeyDown={(e) => {
                if (!slash || !blocks.length) return;
                if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                  e.preventDefault();
                  setPick((i) => (i + (e.key === "ArrowDown" ? 1 : blocks.length - 1)) % blocks.length);
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  block(blocks[Math.min(pick, blocks.length - 1)]);
                } else if (e.key === "Escape") {
                  setSlash(null);
                }
              }}
              onBlur={() => setTimeout(() => setSlash(null), 150)}
              className="w-full resize-none overflow-hidden bg-transparent text-[16px] outline-none placeholder:text-mute/50"
            />
            {slash && blocks.length > 0 && (
              <ul
                role="listbox"
                aria-label={t("projectNotes.blocksTitle")}
                style={{ top: (slash.line + 1) * LINE_PX + 4 }}
                className="absolute left-0 z-20 grid w-64 gap-0.5 rounded-xl border border-line bg-panel p-1 shadow-pop"
              >
                <li className="px-2 pt-1 pb-0.5 text-[11.5px] font-semibold text-mute">{t("projectNotes.blocksTitle")}</li>
                {blocks.map((b, i) => (
                  <li key={b.key} role="option" aria-selected={i === pick}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => block(b)}
                      className={cn("flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13.5px] hover:bg-acc-soft", i === pick && "bg-acc-soft")}
                    >
                      <span aria-hidden className="grid size-8 place-items-center rounded-md border border-line bg-panel-2 text-mute">
                        <b.icon className="size-4" />
                      </span>
                      {t(`projectNotes.blocks.${b.key}`)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          // reading: a click anywhere starts writing
          <div
            role="button"
            tabIndex={0}
            aria-label={t("projectNotes.edit")}
            className="mt-3 min-h-[320px] cursor-text text-[16px] leading-relaxed"
            onClick={() => setEditing(true)}
            onKeyDown={(e) => e.key === "Enter" && setEditing(true)}
          >
            {body.trim() ? <Markdown text={body} /> : <p className="text-mute/60">{t("projectNotes.bodyPlaceholder")}</p>}
          </div>
        )}
        {(save.isError || remove.isError) && (
          <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {errorMessage(t, save.error ?? remove.error)}
          </p>
        )}
      </article>
    </div>
  );
}
