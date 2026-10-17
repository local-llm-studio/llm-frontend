// Pictures made on this PC, shown like ChatGPT's (Phase 13): a large picture in the answer with
// Edit and Download on it, and a full-screen viewer with "Describe edits" (the change starts from
// this picture: image to image, on this PC).
import { ArrowUp, Download, Pencil, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type AttachmentInfo, attachmentUrl } from "@/api/attachments";
import type { Message } from "@/api/types";

/** "Stable Diffusion 1.5 · seed 7\n\nPrompt: a cat" → the prompt and the first line. */
export function pictureCaption(content: string): { prompt: string; meta: string } {
  const m = /Prompt: ([\s\S]+)$/.exec(content);
  return { prompt: m ? m[1].trim() : "", meta: content.split("\n")[0] ?? "" };
}

export function PictureAnswer({ m, onEdit }: { m: Message; onEdit?: (attachmentId: string, change: string) => void }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<{ pic: AttachmentInfo; editing: boolean } | null>(null);
  const pics = (m.attachments ?? []).filter((a) => a.kind === "image");
  const { prompt, meta } = pictureCaption(m.content);
  return (
    <div className="grid justify-items-start gap-1.5">
      {pics.map((pic) => (
        <div key={pic.id} className="group relative max-w-[min(512px,100%)] overflow-hidden rounded-2xl border border-line">
          <button type="button" className="block" aria-label={t("pictures.open")} onClick={() => setOpen({ pic, editing: false })}>
            <img src={attachmentUrl(pic.id)} alt={prompt || pic.filename} className="block h-auto w-full" />
          </button>
          {/* on hover or keyboard focus, like ChatGPT */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between p-2.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
            {onEdit ? (
              <button
                type="button"
                onClick={() => setOpen({ pic, editing: true })}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-black/80"
              >
                <Pencil aria-hidden className="size-3.5" />
                {t("pictures.edit")}
              </button>
            ) : (
              <span />
            )}
            <a
              href={attachmentUrl(pic.id)}
              download={pic.filename}
              aria-label={t("pictures.download")}
              title={t("pictures.download")}
              className="pointer-events-auto inline-flex size-9 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80"
            >
              <Download aria-hidden className="size-4" />
            </a>
          </div>
        </div>
      ))}
      {(prompt || meta) && (
        <p className="max-w-[512px] text-xs text-mute wrap-anywhere" title={meta}>
          {prompt || meta}
        </p>
      )}
      {open && (
        <PictureViewer
          pic={open.pic}
          alt={prompt}
          editing={open.editing}
          onClose={() => setOpen(null)}
          onEdit={onEdit ? (change) => onEdit(open.pic.id, change) : undefined}
        />
      )}
    </div>
  );
}

/** The picture over the whole window: download, close (Esc), and "Describe edits". */
export function PictureViewer({
  pic,
  alt,
  editing,
  onClose,
  onEdit,
}: {
  pic: AttachmentInfo;
  alt: string;
  editing: boolean;
  onClose: () => void;
  onEdit?: (change: string) => void;
}) {
  const { t } = useTranslation();
  const [change, setChange] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing) input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [editing, onClose]);
  const send = () => {
    const text = change.trim();
    if (!text || !onEdit) return;
    onEdit(text);
    onClose();
  };
  return (
    <div role="dialog" aria-modal="true" aria-label={t("pictures.viewer")} className="fixed inset-0 z-50 flex flex-col bg-black/90 text-white">
      <div className="flex justify-end gap-2 p-3">
        <a
          href={attachmentUrl(pic.id)}
          download={pic.filename}
          aria-label={t("pictures.download")}
          title={t("pictures.download")}
          className="inline-flex size-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <Download aria-hidden className="size-5" />
        </a>
        <button
          type="button"
          aria-label={t("common.close")}
          title={t("common.close")}
          onClick={onClose}
          className="inline-flex size-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-4" onClick={onClose}>
        <img src={attachmentUrl(pic.id)} alt={alt || pic.filename} className="max-h-full max-w-full rounded-lg object-contain" onClick={(e) => e.stopPropagation()} />
      </div>
      {onEdit && (
        <form
          className="mx-auto my-4 flex w-[min(640px,92vw)] items-center gap-2 rounded-full border border-white/20 bg-white/10 py-1.5 pr-1.5 pl-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            ref={input}
            aria-label={t("pictures.describeEdits")}
            placeholder={t("pictures.describeEdits")}
            maxLength={1000}
            value={change}
            onChange={(e) => setChange(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[14px] text-white outline-none placeholder:text-white/60"
          />
          <button
            type="submit"
            disabled={!change.trim()}
            aria-label={t("pictures.applyEdit")}
            title={t("pictures.applyEdit")}
            className="inline-flex size-9 items-center justify-center rounded-full bg-white text-black disabled:opacity-40"
          >
            <ArrowUp aria-hidden className="size-5" />
          </button>
        </form>
      )}
    </div>
  );
}
