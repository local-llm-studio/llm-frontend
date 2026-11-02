// The Notion-like editor of a note (BlockNote): "/" for blocks, + and a handle to drag each block,
// code blocks with a language and VS Code's colours, tables, to-dos, pictures. Loaded only when a
// note is open. Pictures are uploaded to this PC; a picture's web link is never loaded (the app would
// fetch from the internet). No video, audio or file blocks.
import "@blocknote/mantine/style.css";
import { codeBlockOptions } from "@blocknote/code-block";
import { BlockNoteSchema, createCodeBlockSpec, defaultBlockSpecs } from "@blocknote/core";
import { en } from "@blocknote/core/locales";
import type { PartialBlock } from "@blocknote/core";
import { BlockNoteView } from "@blocknote/mantine";
import { useCreateBlockNote } from "@blocknote/react";
import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { vscodeHighlighter } from "./noteHighlighter";

const { audio, video, file, ...kept } = defaultBlockSpecs; // video, audio and file blocks are left out (see above)
void [audio, video, file];
const OWN_FILES = "/api/note-files/"; // the only pictures a note shows: those kept on this PC
const schema = BlockNoteSchema.create({
  blockSpecs: { ...kept, codeBlock: createCodeBlockSpec(codeBlockOptions) },
});

/** The app's theme (the `dark` class on <html>), followed when it changes. */
function useDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));
  useEffect(() => {
    const watch = new MutationObserver(() => setDark(document.documentElement.classList.contains("dark")));
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => watch.disconnect();
  }, []);
  return dark;
}

/** What the note page asks of the editor (its AI menu). */
export type NoteEditorApi = {
  /** the selected text, else the whole note, as Markdown */
  text: () => string;
  /** Markdown put under the selection (or the cursor's block, or at the end) */
  insert: (markdown: string) => void;
};

type Props = {
  projectId: string;
  onReady?: (api: NoteEditorApi) => void;
  /** the saved blocks (JSON), or none: then `markdown` is turned into blocks (older notes) */
  doc: string | null | undefined;
  markdown: string;
  placeholder: string;
  /** every change: the blocks as JSON, and the same as Markdown (what a project chat reads) */
  onChange: (doc: string, markdown: string) => void;
};

export default function NoteBlockEditor({ projectId, onReady, doc, markdown, placeholder, onChange }: Props) {
  const dark = useDark();
  const editor = useCreateBlockNote({
    schema,
    extensions: [vscodeHighlighter],
    uploadFile: async (file: File) => {
      const res = await fetch(`/api/folders/${projectId}/note-files`, { method: "POST", body: file });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) throw new Error(data?.error?.code ?? "UPLOAD_FAILED");
      return data.url as string;
    },
    resolveFileUrl: async (url: string) => (url.startsWith(OWN_FILES) ? url : ""),
    dictionary: { ...en, placeholders: { ...en.placeholders, default: placeholder, emptyDocument: placeholder } },
    initialContent: parse(doc),
  });
  // an older note (Markdown only) becomes blocks once; the page gets what its AI menu needs
  useEffect(() => {
    if (!doc && markdown.trim()) editor.replaceBlocks(editor.document, editor.tryParseMarkdownToBlocks(markdown));
    onReady?.({
      text: () => editor.getSelectedText().trim() || editor.blocksToMarkdownLossy(editor.document),
      insert: (md) => {
        const blocks = editor.tryParseMarkdownToBlocks(md);
        const picked = editor.getSelection()?.blocks;
        const at = picked?.length ? picked[picked.length - 1] : editor.getTextCursorPosition().block;
        editor.insertBlocks(blocks, at ?? editor.document[editor.document.length - 1], "after");
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the note opens
  }, []);
  // Each code block's language: the app's own button at the block's top right, always shown.
  // (BlockNote's own list is a <select> inside the block, which the editor redraws while it is
  // open, so it closed by itself; it is hidden, see index.css.)
  const wrap = useRef<HTMLDivElement>(null);
  const [spots, setSpots] = useState<Spot[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const place = () => {
    const box = wrap.current;
    if (!box) return;
    const w = box.getBoundingClientRect();
    const next: Spot[] = [];
    box.querySelectorAll('[data-content-type="codeBlock"]').forEach((el) => {
      const id = el.closest("[data-id]")?.getAttribute("data-id");
      const block = id ? editor.getBlock(id) : undefined;
      if (!block || block.type !== "codeBlock") return;
      const r = el.getBoundingClientRect();
      // in the middle of the block's top bar, measured (its border and height included)
      const bar = el.querySelector(":scope > div")?.getBoundingClientRect() ?? r;
      const top = bar.top - w.top + (bar.height - BUTTON_PX) / 2;
      next.push({ id: block.id, language: String((block.props as { language?: string }).language ?? "text"), top, right: w.right - r.right + 12 });
    });
    // only when something moved or changed (it runs on every change of the editor)
    setSpots((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  };
  // the blocks move when the text above them grows, the window is resized or a block is added
  useEffect(() => {
    const view = wrap.current?.querySelector(".bn-container");
    if (!view) return;
    const again = () => requestAnimationFrame(place);
    const resize = new ResizeObserver(again);
    resize.observe(view);
    const changes = new MutationObserver(again);
    changes.observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-language"] });
    again();
    return () => {
      resize.disconnect();
      changes.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- place reads the editor as it is now
  }, []);
  const languages = codeBlockOptions.supportedLanguages as Record<string, { name: string }>;

  return (
    <div ref={wrap} className="relative">
      <BlockNoteView
        editor={editor}
        theme={dark ? "dark" : "light"}
        className="note-editor"
        onChange={() => {
          onChange(JSON.stringify(editor.document), editor.blocksToMarkdownLossy(editor.document));
          requestAnimationFrame(place);
        }}
      />
      {spots.map((spot) => (
        <DropdownMenu key={spot.id} open={openId === spot.id} onOpenChange={(o) => setOpenId(o ? spot.id : null)}>
          <DropdownMenuTrigger
            aria-label={languages[spot.language]?.name ?? spot.language}
            style={{ top: spot.top, right: spot.right }}
            className="absolute z-10 flex h-7 items-center gap-1.5 rounded-md px-3 text-[12px] text-white/75 outline-none hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-acc [:root:not(.dark)_&]:text-mute [:root:not(.dark)_&]:hover:bg-acc-soft [:root:not(.dark)_&]:hover:text-ink"
          >
            {languages[spot.language]?.name ?? spot.language}
            <ChevronDown aria-hidden className="size-3.5" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto">
            {Object.entries(languages).map(([key, { name }]) => (
              <DropdownMenuItem
                key={key}
                className={cn(key === spot.language && "bg-acc-soft font-semibold")}
                onSelect={() => {
                  // the block this button belongs to, as it is now
                  if (editor.getBlock(spot.id)?.type !== "codeBlock") return;
                  editor.updateBlock(spot.id, { props: { language: key } } as never);
                  requestAnimationFrame(place);
                }}
              >
                {name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </div>
  );
}

type Spot = { id: string; language: string; top: number; right: number };
const BUTTON_PX = 28; // the language button's height (h-7)

function parse(doc: string | null | undefined): PartialBlock[] | undefined {
  if (!doc) return undefined;
  try {
    const blocks = JSON.parse(doc) as PartialBlock[];
    return Array.isArray(blocks) && blocks.length ? blocks : undefined;
  } catch {
    return undefined;
  }
}
