// A project's Notes tab, laid out like Notion: a list of pages on the left, the open page across
// the rest with its emoji and a big title. The text is Markdown: shown formatted, and written on a
// click. While writing, the page is text boxes with its pictures and code boxes (VS Code colours,
// a language list) shown in between; typing "/" at the start of a line offers blocks (headings,
// lists, to-dos, quotes, a code box). Pictures (the toolbar's button, or pasted or dropped in) are
// kept on this PC; a picture's size is its title ("50%"). A page is saved by itself a moment after
// the typing stops. Notes stay on this PC; a project chat reads them only with "Use project notes" on.
// The pages can be searched (titles and text); the AI menu (the project's model, only on a click)
// summarizes, continues, improves or translates the selected text, or the whole page.
import {
  ArrowDown,
  ArrowUp,
  Bold,
  BookOpen,
  CheckSquare,
  ChevronDown,
  Code,
  FileText,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  MoreHorizontal,
  Pencil,
  Plus,
  Quote,
  Search,
  SmilePlus,
  Sparkles,
  SquareCode,
  Trash2,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type NoteAIAction,
  type ProjectNote,
  useCreateNote,
  useDeleteNote,
  useNoteAI,
  useProjectNotes,
  useSaveNote,
  useUploadNotePicture,
} from "@/api/folders";
import { CopyButton } from "@/components/chat/CopyButton";
import { Markdown } from "@/components/chat/Markdown";
import { VsCodeText } from "@/components/chat/VsCodeText";
import { AVATAR_EMOJIS } from "@/components/ui/Avatar";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/format";
import { CODE_LANGUAGES, languageName } from "@/lib/codeColors";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

const SAVE_AFTER_MS = 700; // a pause in typing saves
const LINE_PX = 26; // the text's line height (for placing the "/" menu)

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

// ---- the page as parts: text, pictures and code boxes (the saved text stays plain Markdown) ----

type Part =
  | { kind: "text"; text: string }
  | { kind: "pic"; alt: string; url: string; size: string | null }
  | { kind: "code"; lang: string; code: string };

// a line that is one of the note's own pictures: ![name](/api/note-files/… "50%")
const PICTURE_LINE = /^!\[([^\]\n]*)\]\((\/api\/note-files\/[^\s)]+)(?:\s+"(\d+%)")?\)\s*$/;
const FENCE_OPEN = /^```([\w+#.-]*)\s*$/;
const FENCE_CLOSE = /^```\s*$/;
const SIZES = ["25%", "50%", "75%", "100%"] as const;

/** The note's Markdown split into parts; joining them gives the same text back. */
function parse(body: string): Part[] {
  const lines = body.split("\n");
  const parts: Part[] = [];
  let text: string[] | null = null;
  const flush = () => {
    if (text) parts.push({ kind: "text", text: text.join("\n") });
    text = null;
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const pic = PICTURE_LINE.exec(line);
    if (pic) {
      flush();
      parts.push({ kind: "pic", alt: pic[1], url: pic[2], size: pic[3] ?? null });
      continue;
    }
    const open = FENCE_OPEN.exec(line);
    const end = open ? lines.findIndex((l, j) => j > i && FENCE_CLOSE.test(l)) : -1;
    if (open && end > 0) {
      flush();
      parts.push({ kind: "code", lang: open[1], code: lines.slice(i + 1, end).join("\n") });
      i = end;
      continue;
    }
    (text ??= []).push(line);
  }
  flush();
  return parts.length ? parts : [{ kind: "text", text: "" }];
}

function partText(p: Part): string {
  if (p.kind === "text") return p.text;
  if (p.kind === "pic") return `![${p.alt}](${p.url}${p.size && p.size !== "100%" ? ` "${p.size}"` : ""})`;
  return `\`\`\`${p.lang}\n${p.code}\n\`\`\``;
}
const join = (parts: Part[]) => parts.map(partText).join("\n");

/** Put blocks (pictures, a code box) into text part `i` at `caret`, on their own lines; the text
 * from `from` to `caret` goes (the "/" typed for the menu). Returns the new parts and where the
 * first new block is. */
function splitAt(parts: Part[], i: number, caret: number, blocks: Part[], from = caret) {
  const part = parts[i];
  const text = part?.kind === "text" ? part.text : "";
  const before = text.slice(0, Math.min(from, text.length)).replace(/\n$/, "");
  const after = text.slice(Math.min(caret, text.length)).replace(/^\n/, "");
  const out = parts.slice(0, i);
  if (before) out.push({ kind: "text", text: before });
  const at = out.length;
  out.push(...blocks);
  // always room to go on writing under the last block
  if (after || i + 1 >= parts.length) out.push({ kind: "text", text: after });
  out.push(...parts.slice(i + 1));
  return { next: out, at };
}

/** Wrap the selection (or put `before` at the start of each selected line when `line`). */
function format(text: string, a: number, b: number, before: string, after = "", line = false) {
  if (line) {
    const start = text.lastIndexOf("\n", a - 1) + 1;
    const lines = text.slice(start, b).split("\n").map((l) => before + l);
    return { next: text.slice(0, start) + lines.join("\n") + text.slice(b), cursor: b + before.length * lines.length };
  }
  return { next: text.slice(0, a) + before + text.slice(a, b) + after + text.slice(b), cursor: b + before.length + after.length };
}

const TOOLS = [
  { key: "bold", icon: Bold, before: "**", after: "**" },
  { key: "italic", icon: Italic, before: "_", after: "_" },
  { key: "code", icon: Code, before: "`", after: "`" },
  { key: "todo", icon: CheckSquare, before: "- [ ] ", line: true },
] as const;

// the blocks "/" offers: what each puts at the start of the line (the code box is a block of its own)
const BLOCKS = [
  { key: "h1", icon: Heading1, prefix: "# " },
  { key: "h2", icon: Heading2, prefix: "## " },
  { key: "h3", icon: Heading3, prefix: "### " },
  { key: "todo", icon: CheckSquare, prefix: "- [ ] " },
  { key: "bullets", icon: List, prefix: "- " },
  { key: "numbers", icon: ListOrdered, prefix: "1. " },
  { key: "quote", icon: Quote, prefix: "> " },
  { key: "codeBlock", icon: SquareCode, prefix: "" },
] as const;

/** "/" typed at the start of a line (and what follows it): the block menu is open. */
function slashAt(text: string, caret: number): { start: number; query: string; line: number } | null {
  const lineStart = text.lastIndexOf("\n", caret - 1) + 1;
  const typed = text.slice(lineStart, caret);
  if (!/^\/[\p{L}\d]*$/u.test(typed)) return null;
  return { start: lineStart, query: typed.slice(1).toLowerCase(), line: text.slice(0, lineStart).split("\n").length - 1 };
}

// a code box's languages ("" is plain text): the names written after the three backticks
// (VS Code's ids, with "bash" for its shell scripts)
const LANGUAGES = ["", ...CODE_LANGUAGES.map(languageName)];

// a to-do in the text: "- [ ] ", "1. [x] ", also in a quote ("> - [ ] ")
const TASK = /^((?:[ \t]*>)*[ \t]*(?:[-*+]|\d+[.)])[ \t]+)\[([ xX])\]/gm;

/** The note with its `n`th to-do (in the order they are shown) ticked or unticked. */
function toggleTask(body: string, n: number): string {
  let seen = 0;
  const parts = parse(body).map((p) =>
    p.kind === "text" ? { ...p, text: p.text.replace(TASK, (m, lead: string, mark: string) => (seen++ === n ? `${lead}[${mark === " " ? "x" : " "}]` : m)) } : p,
  );
  return join(parts);
}

/** The language VS Code put on code copied from it (its "vscode-editor-data"), or null. */
function vsCodeMode(data: string): string | null {
  if (!data) return null;
  try {
    const mode = (JSON.parse(data) as { mode?: unknown }).mode;
    return typeof mode === "string" ? mode : null;
  } catch {
    return null;
  }
}

/** How deep a code box's line is indented, and one step more after ":" { ( [ (Enter). */
function indentAfter(line: string, unit: string): string {
  const lead = /^[ \t]*/.exec(line)?.[0] ?? "";
  return /[:{([]\s*$/.test(line) ? lead + unit : lead;
}


/** A file's name as a picture's Markdown text (no brackets, no extension). */
function pictureName(file: File) {
  return file.name.replace(/\.[^.]+$/, "").replace(/[[\]\n]/g, " ").trim().slice(0, 80) || "picture";
}

/** Where the caret was last: the text part and its selection. */
type Spot = { index: number; start: number; end: number };

function NotePage({ note, projectId }: { note: ProjectNote; projectId: string }) {
  const { t, i18n } = useTranslation();
  const save = useSaveNote();
  const ai = useNoteAI();
  const upload = useUploadNotePicture();
  const [icon, setIcon] = useState(note.icon ?? "");
  const [title, setTitle] = useState(note.title);
  const [body, setBody] = useState(note.body);
  // a page with text opens to read; an empty one to write
  const [editing, setEditing] = useState(!note.body.trim());
  const [spot, setSpot] = useState<Spot | null>(null);
  const [closedSlash, setClosedSlash] = useState(false); // Escape closed the "/" menu
  const [pick, setPick] = useState(0);
  const changed = icon !== (note.icon ?? "") || title !== note.title || body !== note.body;
  const scope = `note-${note.id}`; // the page's boxes are found by id (to put the caret back)

  // saved by itself a moment after the typing stops
  useEffect(() => {
    if (!changed) return;
    const timer = setTimeout(() => save.mutate({ id: note.id, icon, title, body }), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is a new object each render
  }, [icon, title, body]);

  const parts = parse(body);
  const active = spot && parts[spot.index]?.kind === "text" ? (parts[spot.index] as { text: string }).text : null;
  const slash = active !== null && spot && !closedSlash && spot.start === spot.end ? slashAt(active, spot.start) : null;
  const blocks = BLOCKS.filter(
    (b) => !slash?.query || t(`projectNotes.blocks.${b.key}`).toLowerCase().includes(slash.query) || b.key.includes(slash.query),
  );

  /** After a change: the caret goes to box `id` at `cursor`. */
  const focusBox = (id: string, cursor: number) =>
    requestAnimationFrame(() => {
      const el = document.getElementById(id) as HTMLTextAreaElement | null;
      el?.focus();
      el?.setSelectionRange(cursor, cursor);
    });
  const setParts = (next: Part[]) => setBody(join(next));
  const setText = (i: number, text: string, cursor?: number) => {
    setParts(parts.map((p, j) => (j === i ? { kind: "text", text } : p)));
    if (cursor !== undefined) {
      setSpot({ index: i, start: cursor, end: cursor });
      focusBox(`${scope}-t${i}`, cursor);
    }
  };
  const setPart = (i: number, p: Part | null) => setParts(p ? parts.map((x, j) => (j === i ? p : x)) : parts.filter((_, j) => j !== i));
  /** A picture or code box one place up or down the page (past the text or block next to it). */
  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= parts.length) return;
    const next = [...parts];
    [next[i], next[j]] = [next[j], next[i]];
    setParts(next);
  };

  const tool = (before: string, after = "", line = false) => {
    if (!spot || active === null) return;
    const { next, cursor } = format(active, spot.start, spot.end, before, after, line);
    setText(spot.index, next, cursor);
  };
  /** A new code box where the caret is (or at the end), with the caret in it. */
  const addCode = (from?: number) => {
    const i = spot && active !== null ? spot.index : parts.length - 1;
    const caret = spot && active !== null ? spot.start : partText(parts[i]).length;
    const { next, at } = splitAt(parts, i, caret, [{ kind: "code", lang: "", code: "" }], from);
    setParts(next);
    setSpot(null);
    focusBox(`${scope}-c${at}`, 0);
  };
  const block = (b: (typeof BLOCKS)[number]) => {
    if (!slash || !spot || active === null) return;
    if (b.key === "codeBlock") return addCode(slash.start);
    setText(spot.index, active.slice(0, slash.start) + b.prefix + active.slice(spot.start), slash.start + b.prefix.length);
  };

  // pictures go where the caret was (or at the end), each on its own line
  const addPictures = async (files: File[]) => {
    const pics: Part[] = [];
    for (const file of files.filter((f) => f.type.startsWith("image/"))) {
      const url = await upload.mutateAsync({ projectId, file }).catch(() => null);
      if (!url) break; // the error is shown under the page
      pics.push({ kind: "pic", alt: pictureName(file), url, size: null });
    }
    if (!pics.length) return;
    const where = spot;
    setBody((cur) => {
      const now = parse(cur);
      const ok = where && now[where.index]?.kind === "text";
      const i = ok ? where.index : now.length - 1;
      const caret = ok ? where.start : partText(now[i]).length;
      return join(splitAt(now, i, caret, pics).next);
    });
    setSpot(null);
  };

  // the AI works on the selected text (or the whole page) and puts its answer under it
  const askAI = (action: NoteAIAction, target?: string) => {
    const where = editing && spot && active !== null && spot.end > spot.start ? spot : null;
    const picked = where && active !== null ? active.slice(where.start, where.end).trim() : "";
    const text = picked || body;
    if (!text.trim()) return;
    ai.mutate(
      { id: note.id, action, text, target },
      {
        onSuccess: (r) =>
          setBody((cur) => {
            const answer = r.text.trim();
            const now = parse(cur);
            const part = where ? now[where.index] : null;
            if (!where || part?.kind !== "text") return `${cur.replace(/\s+$/, "")}${cur.trim() ? "\n\n" : ""}${answer}\n`;
            const found = part.text.indexOf("\n", where.end);
            const at = found < 0 ? part.text.length : found;
            const head = part.text.slice(0, at);
            const tail = part.text.slice(at).replace(/^\n+/, "");
            now[where.index] = { kind: "text", text: `${head}\n\n${answer}\n${tail ? `\n${tail}` : ""}` };
            return join(now);
          }),
      },
    );
  };

  // a text box: its "/" menu, the toolbar's spot, and pictures pasted or dropped into it
  const textBox = (i: number | null, text: string, slot: number) => {
    const onlyOne = parts.length === 1;
    const id = i === null ? `${scope}-v${slot}` : `${scope}-t${i}`;
    const remember = (el: HTMLTextAreaElement) => i !== null && setSpot({ index: i, start: el.selectionStart, end: el.selectionEnd });
    const filesOf = (list: FileList) => [...list].filter((f) => f.type.startsWith("image/"));
    return (
      <div key={id} className="relative">
        <textarea
          id={id}
          aria-label={t("projectNotes.body")}
          placeholder={onlyOne ? t("projectNotes.bodyPlaceholder") : undefined}
          value={text}
          maxLength={100_000}
          spellCheck={false}
          rows={1}
          style={{ lineHeight: `${LINE_PX}px` }}
          onChange={(e) => {
            const el = e.target;
            setClosedSlash(false);
            setPick(0);
            if (i !== null) {
              setText(i, el.value);
              setSpot({ index: i, start: el.selectionStart, end: el.selectionEnd });
              return;
            }
            // a gap between two blocks becomes text of its own
            const next = [...parts.slice(0, slot), { kind: "text", text: el.value } as Part, ...parts.slice(slot)];
            setParts(next);
            setSpot({ index: slot, start: el.selectionStart, end: el.selectionEnd });
            focusBox(`${scope}-t${slot}`, el.selectionStart);
          }}
          onSelect={(e) => remember(e.currentTarget)}
          onFocus={(e) => remember(e.currentTarget)}
          onPaste={(e) => {
            const files = filesOf(e.clipboardData.files);
            if (files.length) {
              e.preventDefault();
              void addPictures(files);
              return;
            }
            // code copied from VS Code (or an editor built on it) says its language: it becomes a code box
            const mode = vsCodeMode(e.clipboardData.getData("vscode-editor-data"));
            const code = e.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n").replace(/\n$/, "");
            if (mode === null || !code.includes("\n")) return;
            e.preventDefault();
            const box: Part = { kind: "code", lang: languageName(mode), code };
            const el = e.currentTarget;
            const { next, at } =
              i === null
                ? { next: [...parts.slice(0, slot), box, ...parts.slice(slot)], at: slot }
                : splitAt(parts, i, el.selectionEnd, [box], el.selectionStart);
            setParts(next);
            setSpot(null);
            focusBox(`${scope}-c${at}`, code.length);
          }}
          onDrop={(e) => {
            const files = filesOf(e.dataTransfer.files);
            if (!files.length) return;
            e.preventDefault();
            void addPictures(files);
          }}
          onKeyDown={(e) => {
            if (!slash || spot?.index !== i || !blocks.length) return;
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              setPick((n) => (n + (e.key === "ArrowDown" ? 1 : blocks.length - 1)) % blocks.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              block(blocks[Math.min(pick, blocks.length - 1)]);
            } else if (e.key === "Escape") {
              setClosedSlash(true);
            }
          }}
          onBlur={() => setTimeout(() => setClosedSlash(true), 150)}
          className={cn(
            "block w-full resize-none overflow-hidden bg-transparent text-[16px] outline-none [field-sizing:content] placeholder:text-mute/50",
            onlyOne && "min-h-[320px]",
          )}
        />
        {slash && i !== null && spot?.index === i && blocks.length > 0 && (
          <ul
            role="listbox"
            aria-label={t("projectNotes.blocksTitle")}
            style={{ top: (slash.line + 1) * LINE_PX + 4 }}
            className="absolute left-0 z-20 grid w-64 gap-0.5 rounded-xl border border-line bg-panel p-1 shadow-pop"
          >
            <li className="px-2 pt-1 pb-0.5 text-[11.5px] font-semibold text-mute">{t("projectNotes.blocksTitle")}</li>
            {blocks.map((b, n) => (
              <li key={b.key} role="option" aria-selected={n === pick}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => block(b)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[13.5px] hover:bg-acc-soft",
                    n === pick && "bg-acc-soft",
                  )}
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
    );
  };

  // the page while writing: text boxes, with each picture and code box in between; where two
  // blocks meet (or a block starts or ends the page) an empty box lets text go there
  const page: ReactNode[] = [];
  for (let p = 0; p <= parts.length; p++) {
    const gap = (p === 0 || parts[p - 1].kind !== "text") && (p === parts.length || parts[p].kind !== "text");
    if (gap) page.push(textBox(null, "", p));
    if (p === parts.length) break;
    const part = parts[p];
    const i = p;
    if (part.kind === "text") page.push(textBox(i, part.text, p));
    else {
      const moves = { canUp: i > 0, canDown: i < parts.length - 1, onMove: (by: -1 | 1) => move(i, by) };
      if (part.kind === "pic") page.push(<NotePicture key={`${scope}-p${i}`} part={part} onChange={(x) => setPart(i, x)} {...moves} />);
      else page.push(<CodeBox key={`${scope}-c${i}`} id={`${scope}-c${i}`} part={part} onChange={(x) => setPart(i, x)} {...moves} />);
    }
  }

  const toolButton = "grid size-7 place-items-center rounded-md text-mute hover:bg-acc-soft hover:text-ink disabled:opacity-50";

  return (
    <div className="relative min-h-0 min-w-0 overflow-auto">
      {/* top bar: when it was saved, the formatting tools, reading or writing, and the AI menu */}
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-1 bg-panel/90 px-4 py-2 backdrop-blur">
        <span role="status" className="min-w-0 flex-1 truncate text-xs text-mute">
          {upload.isPending
            ? t("projectNotes.addingPicture")
            : save.isPending || changed
              ? t("projectNotes.saving")
              : t("projectNotes.saved", { when: formatDateTime(note.updated_at, i18n.language) })}
        </span>
        {ai.isError && (
          <span role="alert" className="max-w-md truncate text-xs text-rec" title={errorMessage(t, ai.error)}>
            {errorMessage(t, ai.error)}
          </span>
        )}
        {editing && (
          <div role="toolbar" aria-label={t("projectNotes.toolbar")} className="flex gap-0.5">
            {TOOLS.map((x) => (
              <button
                key={x.key}
                type="button"
                aria-label={t(`projectNotes.tools.${x.key}`)}
                title={t(`projectNotes.tools.${x.key}`)}
                className={toolButton}
                onMouseDown={(e) => e.preventDefault()} // keep the text's selection
                onClick={() => tool(x.before, "after" in x ? x.after : "", "line" in x && x.line)}
              >
                <x.icon aria-hidden className="size-4" />
              </button>
            ))}
            <button
              type="button"
              aria-label={t("projectNotes.tools.codeBox")}
              title={t("projectNotes.tools.codeBox")}
              className={toolButton}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => addCode()}
            >
              <SquareCode aria-hidden className="size-4" />
            </button>
            <label
              aria-label={t("projectNotes.tools.picture")}
              title={t("projectNotes.tools.picture")}
              className={cn(toolButton, "cursor-pointer", upload.isPending && "pointer-events-none opacity-50")}
              onMouseDown={(e) => e.preventDefault()}
            >
              <ImagePlus aria-hidden className="size-4" />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                multiple
                className="sr-only"
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  e.target.value = ""; // the same file can be picked again
                  void addPictures(files);
                }}
              />
            </label>
          </div>
        )}
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] text-mute hover:bg-acc-soft hover:text-ink"
        >
          {editing ? <BookOpen aria-hidden className="size-4" /> : <Pencil aria-hidden className="size-4" />}
          {editing ? t("projectNotes.read") : t("projectNotes.edit")}
        </button>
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
              focusBox(`${scope}-t0`, 0);
            }
          }}
          className="w-full bg-transparent text-[40px] leading-tight font-bold outline-none placeholder:text-mute/40"
        />
        {editing ? (
          <div className="mt-3 grid min-h-[320px] content-start gap-1">{page}</div>
        ) : (
          // reading: a click on the text (not on a link or a button in it) starts writing
          <div
            role="button"
            tabIndex={0}
            aria-label={t("projectNotes.edit")}
            className="vs-code mt-3 min-h-[320px] cursor-text text-[16px] leading-relaxed"
            onClick={(e) => {
              const target = e.target as HTMLElement;
              // a to-do's box ticks (or unticks) it right here, as in Notion
              if (target instanceof HTMLInputElement && target.type === "checkbox") {
                const boxes = [...e.currentTarget.querySelectorAll('input[type="checkbox"]')];
                setBody(toggleTask(body, boxes.indexOf(target)));
                return;
              }
              if (target.closest("a, button, input")) return;
              setEditing(true);
            }}
            onKeyDown={(e) => e.target === e.currentTarget && e.key === "Enter" && setEditing(true)}
          >
            {body.trim() ? <Markdown text={body} pictures /> : <p className="text-mute/60">{t("projectNotes.bodyPlaceholder")}</p>}
          </div>
        )}
        {(save.isError || upload.isError) && (
          <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {errorMessage(t, save.error ?? upload.error)}
          </p>
        )}
      </article>
    </div>
  );
}

type Moves = { canUp: boolean; canDown: boolean; onMove: (by: -1 | 1) => void };

/** Up and down for a picture or a code box (it goes past the text or block next to it). */
function MoveButtons({ canUp, canDown, onMove, className }: Moves & { className: string }) {
  const { t } = useTranslation();
  return (
    <>
      <button type="button" aria-label={t("projectNotes.moveUp")} title={t("projectNotes.moveUp")} disabled={!canUp} onClick={() => onMove(-1)} className={className}>
        <ArrowUp aria-hidden className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label={t("projectNotes.moveDown")}
        title={t("projectNotes.moveDown")}
        disabled={!canDown}
        onClick={() => onMove(1)}
        className={className}
      >
        <ArrowDown aria-hidden className="size-3.5" />
      </button>
    </>
  );
}

/** A picture while writing: shown as it will be, with its sizes, moves and Remove on top when pointed at. */
function NotePicture({ part, onChange, ...moves }: { part: Extract<Part, { kind: "pic" }>; onChange: (p: Part | null) => void } & Moves) {
  const { t } = useTranslation();
  const size = part.size ?? "100%";
  const icon = "grid size-6 place-items-center rounded text-mute hover:bg-acc-soft hover:text-ink disabled:opacity-40";
  return (
    <figure className="group relative my-1 w-fit max-w-full" style={{ width: size }}>
      <img src={part.url} alt={part.alt} draggable={false} className="block w-full rounded-lg" />
      <div
        role="group"
        aria-label={t("projectNotes.pictureSize")}
        className="absolute top-2 right-2 flex gap-0.5 rounded-md border border-line bg-panel/95 p-0.5 opacity-0 shadow-pop group-hover:opacity-100 focus-within:opacity-100"
      >
        {SIZES.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={size === s}
            onClick={() => onChange({ ...part, size: s === "100%" ? null : s })}
            className={cn("rounded px-1.5 py-0.5 text-[11.5px] text-mute hover:bg-acc-soft hover:text-ink", size === s && "bg-acc-soft text-ink")}
          >
            {s}
          </button>
        ))}
        <MoveButtons {...moves} className={icon} />
        <button
          type="button"
          aria-label={t("projectNotes.pictureRemove")}
          title={t("projectNotes.pictureRemove")}
          onClick={() => onChange(null)}
          className={cn(icon, "hover:text-rec")}
        >
          <Trash2 aria-hidden className="size-3.5" />
        </button>
      </div>
    </figure>
  );
}

/** A code box while writing, like VS Code: dark, coloured as it is typed, its language at the top
 * right. The colours (VS Code's own grammars, lib/codeColors) are a copy under a see-through text
 * box. Tab and Shift+Tab indent and outdent; Enter keeps the line's indent (one more after ":" { ( [). */
function CodeBox({ id, part, onChange, ...moves }: { id: string; part: Extract<Part, { kind: "code" }>; onChange: (p: Part | null) => void } & Moves) {
  const { t } = useTranslation();
  const label = part.lang || t("projectNotes.code.plain");
  const unit = /^(py|python)$/i.test(part.lang) ? "    " : "  "; // Python's own four spaces
  const icon = "grid size-7 place-items-center rounded-md text-[#c5c5c5] hover:bg-white/10 disabled:opacity-40";
  /** The code with `from`..`to` replaced, and the caret put at `caret`. */
  const edit = (el: HTMLTextAreaElement, from: number, to: number, text: string, caret: number) => {
    onChange({ ...part, code: part.code.slice(0, from) + text + part.code.slice(to) });
    requestAnimationFrame(() => el.setSelectionRange(caret, caret));
  };
  return (
    <div className="vs-code my-1.5">
      <div className="code-box overflow-hidden rounded-lg border border-[#2b2b2b]">
        <div className="flex min-h-10 items-center justify-end gap-1 border-b border-white/10 px-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("projectNotes.code.language")}
              className="flex h-7 items-center gap-1 rounded-md px-2 text-[12px] text-[#c5c5c5] outline-none hover:bg-white/10"
            >
              {label}
              <ChevronDown aria-hidden className="size-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-72 overflow-auto">
              {LANGUAGES.map((l) => (
                <DropdownMenuItem key={l || "plain"} onSelect={() => onChange({ ...part, lang: l })}>
                  {l || t("projectNotes.code.plain")}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <CopyButton text={part.code} iconOnly className="size-7 text-[#c5c5c5] hover:bg-white/10" />
          <MoveButtons {...moves} className={icon} />
          <button
            type="button"
            aria-label={t("projectNotes.code.remove")}
            title={t("projectNotes.code.remove")}
            onClick={() => onChange(null)}
            className={cn(icon, "hover:text-rec")}
          >
            <Trash2 aria-hidden className="size-3.5" />
          </button>
        </div>
        <div className="grid font-mono text-[13px] leading-5 *:[grid-area:1/1]">
          <pre aria-hidden className="pointer-events-none m-0 px-4 py-3 whitespace-pre-wrap wrap-anywhere">
            {/* the extra line keeps the copy as tall as the box when the code ends with a new line */}
            <code>
              <VsCodeText code={part.code} language={part.lang} />
              {"\n"}
            </code>
          </pre>
          <textarea
            id={id}
            aria-label={t("projectNotes.code.box", { language: label })}
            value={part.code}
            spellCheck={false}
            maxLength={100_000}
            onChange={(e) => onChange({ ...part, code: e.target.value })}
            onKeyDown={(e) => {
              const el = e.currentTarget;
              const a = el.selectionStart;
              const b = el.selectionEnd;
              const lineStart = part.code.lastIndexOf("\n", a - 1) + 1;
              if (e.key === "Tab" && !e.shiftKey) {
                e.preventDefault(); // Tab indents, as in an editor
                edit(el, a, b, unit, a + unit.length);
              } else if (e.key === "Tab") {
                e.preventDefault(); // Shift+Tab: the line one step back
                const lead = /^ */.exec(part.code.slice(lineStart))?.[0].length ?? 0;
                const cut = Math.min(lead, unit.length);
                if (cut) edit(el, lineStart, lineStart + cut, "", Math.max(lineStart, a - cut));
              } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault(); // the new line starts as deep as this one
                const indent = indentAfter(part.code.slice(lineStart, a), unit);
                edit(el, a, b, `\n${indent}`, a + 1 + indent.length);
              }
            }}
            className="resize-none overflow-hidden bg-transparent px-4 py-3 whitespace-pre-wrap text-transparent caret-white outline-none wrap-anywhere selection:bg-[#264f78]"
          />
        </div>
      </div>
    </div>
  );
}
