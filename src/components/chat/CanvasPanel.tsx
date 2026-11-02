// Canvas: edit a code block or an answer beside the chat. Each saved edit and
// each "Ask AI to change…" makes a new version; any version can be opened, compared with the
// one before it, previewed (HTML/SVG, in the sandbox), copied or downloaded.
import { QueryClientContext } from "@tanstack/react-query";
import { History, PanelsTopLeft, X } from "lucide-react";
import { useContext, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { type CanvasDoc, useCanvas, useCanvasActions, useCanvasPanel, useChatCanvases, useOpenInCanvas } from "@/api/canvas";
import { errorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/format";
import { Input, Select, Textarea } from "@/components/ui/input";
import { saveBlob } from "@/lib/exportAnswer";
import { lineDiff } from "@/lib/lineDiff";
import { cn } from "@/lib/utils";
import { activeChatId, useUi } from "@/stores/ui";
import { CopyButton } from "./CopyButton";
import { IconButton } from "./IconButton";
import { canPreview, PreviewPanel, previewDocument } from "./PreviewPanel";

const EXT: Record<string, string> = { md: "md", markdown: "md", html: "html", svg: "svg", python: "py", py: "py", javascript: "js", js: "js", typescript: "ts", ts: "ts", json: "json", css: "css", sql: "sql", csv: "csv", "": "txt" };

export function CanvasHost() {
  const openId = useCanvasPanel((s) => s.openId);
  const close = useCanvasPanel((s) => s.close);
  const canvas = useCanvas(openId).data;
  if (!openId || !canvas) return null;
  return <CanvasPanel canvas={canvas} onClose={close} />;
}

export function CanvasPanel({ canvas, onClose }: { canvas: CanvasDoc; onClose: () => void }) {
  const { t } = useTranslation();
  const last = canvas.versions.length - 1;
  const [picked, setPicked] = useState<{ count: number; index: number } | null>(null);
  // a new version (saved or written by the AI) is shown at once
  const index = picked && picked.count === canvas.versions.length ? picked.index : last;
  return createPortal(
    <div role="dialog" aria-label={t("canvas.title", { title: canvas.title })} className="fixed inset-y-0 right-0 z-40 flex w-[min(820px,94vw)] flex-col border-l border-line bg-panel shadow-xl">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-semibold">{canvas.title}</span>
        <History aria-hidden className="size-4 text-mute" />
        <Select
          aria-label={t("canvas.version")}
          value={index}
          onChange={(e) => setPicked({ count: canvas.versions.length, index: Number(e.target.value) })}
        >
          {canvas.versions.map((v, i) => (
            <option key={i} value={i}>
              {t("canvas.versionN", { n: i + 1 })}
              {v.note ? ` · ${v.note.slice(0, 40)}` : ""}
            </option>
          ))}
        </Select>
        <IconButton label={t("canvas.close")} onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <Editor key={`${canvas.id}-${index}-${canvas.versions.length}`} canvas={canvas} index={index} />
    </div>,
    document.body,
  );
}

function Editor({ canvas, index }: { canvas: CanvasDoc; index: number }) {
  const { t } = useTranslation();
  const { save, revise } = useCanvasActions();
  const shown = canvas.versions[index]?.text ?? "";
  const [draft, setDraft] = useState(shown);
  const [instruction, setInstruction] = useState("");
  const [showDiff, setShowDiff] = useState(false);
  const [preview, setPreview] = useState(false);
  const changed = draft !== shown;
  const diff = showDiff && index > 0 ? lineDiff(canvas.versions[index - 1].text, shown) : null;
  const ext = EXT[canvas.language] ?? "txt";
  const error = save.error ?? revise.error;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 p-3 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" disabled={!changed || save.isPending} onClick={() => save.mutate({ id: canvas.id, text: draft })}>
          {t("canvas.save")}
        </Button>
        {index > 0 && (
          <Button size="sm" aria-pressed={showDiff} onClick={() => setShowDiff((v) => !v)}>
            {t("canvas.changes")}
          </Button>
        )}
        {canPreview(canvas.language, draft) && (
          <Button size="sm" onClick={() => setPreview(true)}>
            {t("chat.preview")}
          </Button>
        )}
        <CopyButton text={draft} />
        <Button size="sm" onClick={() => saveBlob(new Blob([draft], { type: "text/plain;charset=utf-8" }), `${canvas.title.replace(/[\\/:*?"<>|]/g, "").slice(0, 60) || "canvas"}.${ext}`)}>
          {t("canvas.download")}
        </Button>
        {changed && <span className="text-warn">{t("canvas.unsaved")}</span>}
      </div>
      {diff ? (
        <pre aria-label={t("canvas.changes")} className="min-h-0 flex-1 overflow-auto rounded-md border border-line bg-bg p-2 font-mono text-xs whitespace-pre-wrap wrap-anywhere">
          {diff.map((p, i) => (
            <div key={i} className={cn(p.kind === "added" && "bg-ok/15 text-ok", p.kind === "removed" && "bg-rec/15 text-rec line-through")}>
              {p.kind === "added" ? "+ " : p.kind === "removed" ? "- " : "  "}
              {p.text}
            </div>
          ))}
        </pre>
      ) : (
        <Textarea
          aria-label={t("canvas.editor")}
          spellCheck={canvas.language === "md" || canvas.language === ""}
          className={cn("min-h-0 flex-1 resize-none", canvas.language && canvas.language !== "md" && "font-mono text-xs")}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
      )}
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!instruction.trim()) return;
          // unsaved edits are kept as a version first, so the AI changes what is on screen
          const go = () => revise.mutate({ id: canvas.id, instruction: instruction.trim() }, { onSuccess: () => setInstruction("") });
          if (changed) save.mutate({ id: canvas.id, text: draft }, { onSuccess: go });
          else go();
        }}
      >
        <Input
          className="min-w-0 flex-1"
          aria-label={t("canvas.ask")}
          placeholder={t("canvas.askPlaceholder")}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
        />
        <Button type="submit" disabled={!instruction.trim() || revise.isPending}>
          {revise.isPending ? t("canvas.writing") : t("canvas.ask")}
        </Button>
      </form>
      {error && <p role="alert" className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
      {preview && <PreviewPanel html={previewDocument(canvas.language, draft)} onClose={() => setPreview(false)} />}
    </div>
  );
}

/** The canvases made in this chat (header): open one again in the side panel. None: no button. */
export function ChatCanvases({ chatId }: { chatId: string }) {
  const { t, i18n } = useTranslation();
  const list = useChatCanvases(chatId).data;
  const open = useCanvasPanel((s) => s.open);
  if (!Array.isArray(list) || list.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t("canvas.list", { count: list.length })}>
          <PanelsTopLeft aria-hidden />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 min-w-64 overflow-y-auto">
        {list.map((c) => (
          <DropdownMenuItem key={c.id} className="flex items-center gap-2" onSelect={() => open(c.id)}>
            <span className="min-w-0 flex-1 truncate">{c.title || t("canvas.untitled")}</span>
            <span className="text-xs text-mute">{formatDateTime(c.updated_at, i18n.language)}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "Canvas" on a code block or an answer: opens it in a new canvas of the open chat. */
export function CanvasButton({ text, language, title, variant = "button" }: { text: string; language: string; title: string; variant?: "button" | "icon" | "item" }) {
  // an answer drawn outside the app (no query client), e.g. alone in a test: no button
  return useContext(QueryClientContext) ? <CanvasButtonInner text={text} language={language} title={title} variant={variant} /> : null;
}

function CanvasButtonInner({ text, language, title, variant }: { text: string; language: string; title: string; variant: "button" | "icon" | "item" }) {
  const { t } = useTranslation();
  const chatId = useUi(activeChatId);
  const open = useOpenInCanvas();
  const go = () => open({ chat_id: chatId, title, language, text });
  if (variant === "item")
    return (
      <DropdownMenuItem className="flex items-center gap-2" onSelect={go}>
        <PanelsTopLeft aria-hidden className="size-4 text-mute" />
        {t("canvas.open")}
      </DropdownMenuItem>
    );
  if (variant === "icon")
    return (
      <IconButton label={t("canvas.open")} onClick={go}>
        <PanelsTopLeft aria-hidden />
      </IconButton>
    );
  return (
    <Button size="sm" variant="default" className="py-0 text-[11px]" onClick={go}>
      {t("canvas.short")}
    </Button>
  );
}
