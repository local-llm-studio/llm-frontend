import { FileText, Paperclip, Pencil, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ATTACH_ACCEPT, type AttachmentInfo, attachmentUrl, deleteAttachment, uploadAttachment } from "@/api/attachments";
import { errorMessage } from "@/api/client";
import { PictureViewer } from "@/components/chat/Pictures";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

export interface PendingFile {
  key: string;
  name: string;
  state: "uploading" | "ready" | "error";
  info?: AttachmentInfo;
  error?: string;
  /** Local preview of an image (object URL), shown before it is sent. */
  preview?: string;
  /** Long text pasted into the composer, sent as a .txt file (like Claude's "Pasted" card). */
  pasted?: string;
}

let counter = 0;

/** A paste this long becomes a card instead of filling the message box. */
export const LONG_PASTE_CHARS = 2000;
export const LONG_PASTE_LINES = 40;
export const isLongPaste = (text: string) => text.length >= LONG_PASTE_CHARS || text.split("\n").length >= LONG_PASTE_LINES;

const pastedFile = (text: string, now = new Date()) =>
  new File([text], `pasted-${now.toISOString().slice(0, 19).replace(/[-:T]/g, "")}-${counter + 1}.txt`, { type: "text/plain" });

/** Files pasted with Ctrl+V (a screenshot, or files copied in Explorer). When the clipboard also
 * holds text (e.g. copied from Word, which adds a picture of it), the text is pasted instead.
 * A pasted screenshot has no real name ("image.png"), so it gets one with the time. */
export function pastedFiles(data: DataTransfer | null, now = new Date()): File[] {
  if (!data || !data.files.length || data.getData("text/plain").trim()) return [];
  const stamp = now.toISOString().slice(0, 19).replace(/[-:T]/g, "");
  return Array.from(data.files).map((f, i) =>
    /^image\.(png|jpe?g|gif|webp)$/i.test(f.name) || !f.name
      ? new File([f], `pasted-${stamp}${i ? `-${i + 1}` : ""}.${(f.type.split("/")[1] || "png").replace("jpeg", "jpg")}`, { type: f.type })
      : f,
  );
}

/** Files waiting in the composer: uploaded at once, sent with the next message. */
export function useComposerFiles() {
  const { t } = useTranslation();
  const [files, setFiles] = useState<PendingFile[]>([]);
  const live = useRef(files);
  useEffect(() => {
    live.current = files;
  }, [files]);
  // Object URLs are released when the composer goes away.
  useEffect(() => () => live.current.forEach((f) => f.preview && URL.revokeObjectURL(f.preview)), []);

  const upload = (key: string, file: File) =>
    uploadAttachment(file).then(
      (info) => setFiles((fs) => fs.map((f) => (f.key === key ? { ...f, state: "ready", info } : f))),
      (e) => setFiles((fs) => fs.map((f) => (f.key === key ? { ...f, state: "error", error: errorMessage(t, e) } : f))),
    );
  const add = (list: FileList | File[]) => {
    for (const file of Array.from(list)) {
      const key = `f${++counter}`;
      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      setFiles((fs) => [...fs, { key, name: file.name, state: "uploading", preview }]);
      void upload(key, file);
    }
  };
  /** Long pasted text: kept as text for the card and its editor, uploaded as a .txt file. */
  const addPasted = (text: string) => {
    const file = pastedFile(text);
    const key = `f${++counter}`;
    setFiles((fs) => [...fs, { key, name: file.name, state: "uploading", pasted: text }]);
    void upload(key, file);
  };
  /** Edited pasted text replaces the uploaded file (same card, same place). */
  const editPasted = (key: string, text: string) => {
    const old = live.current.find((x) => x.key === key);
    if (!old || old.pasted === text) return;
    if (old.info) void deleteAttachment(old.info.id).catch(() => {});
    setFiles((fs) => fs.map((f) => (f.key === key ? { ...f, state: "uploading", info: undefined, error: undefined, pasted: text } : f)));
    void upload(key, new File([text], old.name, { type: "text/plain" }));
  };
  const remove = (key: string) => {
    const f = live.current.find((x) => x.key === key);
    if (f?.info) void deleteAttachment(f.info.id).catch(() => {});
    if (f?.preview) URL.revokeObjectURL(f.preview);
    setFiles((fs) => fs.filter((x) => x.key !== key));
  };
  /** After sending: the files now belong to the message. */
  const clear = () => {
    live.current.forEach((f) => f.preview && URL.revokeObjectURL(f.preview));
    setFiles([]);
  };
  const ready = files.filter((f) => f.state === "ready").map((f) => f.info!);
  return {
    files,
    add,
    addPasted,
    editPasted,
    remove,
    clear,
    ids: ready.map((a) => a.id),
    hasImages: ready.some((a) => a.kind === "image"),
    uploading: files.some((f) => f.state === "uploading"),
  };
}

export function AttachButton({ onFiles, disabled }: { onFiles: (files: FileList) => void; disabled?: boolean }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        className="h-9 w-9 p-0"
        aria-label={t("attach.add")}
        title={t("attach.addHint")}
        disabled={disabled}
        onClick={() => input.current?.click()}
      >
        <Paperclip className="size-4" aria-hidden />
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept={ATTACH_ACCEPT}
        className="hidden"
        aria-label={t("attach.add")}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = "";
        }}
      />
    </>
  );
}

export function PendingChips({
  files,
  onRemove,
  onEdit,
}: {
  files: PendingFile[];
  onRemove: (key: string) => void;
  onEdit?: (key: string, text: string) => void;
}) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState<{ key: string; text: string } | null>(null);
  if (!files.length) return null;
  return (
    <>
    <ul className="flex flex-wrap items-end gap-1.5" aria-label={t("attach.pending")}>
      {files.map((f) =>
        f.pasted !== undefined ? (
          <li
            key={f.key}
            className={`relative flex h-28 w-36 flex-col justify-between rounded-lg border bg-panel p-2 text-xs ${f.state === "error" ? "border-rec" : "border-line"}`}
          >
            <p className="line-clamp-4 text-[10.5px] leading-snug break-all text-mute" title={f.error}>
              {f.pasted.slice(0, 300)}
            </p>
            <span className="flex items-center justify-between gap-1">
              <span className="rounded border border-line px-1 py-px text-[10px] font-semibold tracking-wide uppercase">
                {f.state === "uploading" ? t("attach.uploading") : f.state === "error" ? t("attach.failed") : t("attach.pasted")}
              </span>
              {onEdit && (
                <button
                  type="button"
                  className="rounded p-1 text-mute hover:bg-acc-soft"
                  aria-label={t("attach.editPasted")}
                  title={t("attach.editPasted")}
                  onClick={() => setEditing({ key: f.key, text: f.pasted ?? "" })}
                >
                  <Pencil className="size-3.5" aria-hidden />
                </button>
              )}
            </span>
            <button
              type="button"
              className="absolute -top-1.5 -right-1.5 rounded-full border border-line bg-panel p-0.5 text-mute hover:bg-acc-soft"
              aria-label={t("attach.remove", { name: t("attach.pastedText") })}
              onClick={() => onRemove(f.key)}
            >
              <X className="size-3" aria-hidden />
            </button>
          </li>
        ) : (
        <li
          key={f.key}
          className={`flex max-w-64 items-center gap-1.5 rounded-md border px-1.5 py-1 text-xs ${f.state === "error" ? "border-rec" : "border-line"}`}
        >
          {f.preview ? (
            <img src={f.preview} alt="" className="size-7 rounded object-cover" />
          ) : (
            <FileText className="size-4 text-mute" aria-hidden />
          )}
          <span className="min-w-0">
            <span className="block truncate">{f.name}</span>
            <span className={`block ${f.state === "error" ? "text-rec" : "text-mute"} wrap-anywhere`}>
              {f.state === "uploading"
                ? t("attach.uploading")
                : f.state === "error"
                  ? f.error
                  : f.info?.kind === "document"
                    ? t("attach.textChars", { count: f.info.text_chars })
                    : t("attach.image")}
            </span>
          </span>
          <button
            type="button"
            className="rounded p-0.5 text-mute hover:bg-acc-soft"
            aria-label={t("attach.remove", { name: f.name })}
            onClick={() => onRemove(f.key)}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </li>
        ),
      )}
    </ul>
    {editing && (
      <Dialog open onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent
          title={t("attach.pastedText")}
          className="w-[min(720px,94vw)]"
          footer={
            <>
              <Button onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
              <Button
                variant="primary"
                disabled={!editing.text.trim()}
                onClick={() => {
                  onEdit?.(editing.key, editing.text);
                  setEditing(null);
                }}
              >
                {t("common.save")}
              </Button>
            </>
          }
        >
          <div className="px-[18px] py-3">
            <Textarea
              aria-label={t("attach.pastedText")}
              className="h-[55vh] w-full font-mono text-[12.5px]"
              value={editing.text}
              onChange={(e) => setEditing({ ...editing, text: e.target.value })}
            />
          </div>
        </DialogContent>
      </Dialog>
    )}
    </>
  );
}

/** Files on a sent message: image thumbnails (open in the app's viewer, like a generated
 * picture), document chips (download the stored file). */
export function MessageAttachments({ items }: { items: AttachmentInfo[] }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState<AttachmentInfo | null>(null);
  if (!items.length) return null;
  return (
    <div className="mb-1.5 flex flex-wrap gap-1.5" aria-label={t("attach.onMessage")}>
      {items.map((a) =>
        a.kind === "image" ? (
          <button key={a.id} type="button" title={a.filename} aria-label={t("pictures.open")} onClick={() => setOpen(a)}>
            <img src={attachmentUrl(a.id)} alt={a.filename} className="max-h-40 max-w-60 rounded-md border border-line object-contain" />
          </button>
        ) : (
          <a
            key={a.id}
            href={attachmentUrl(a.id)}
            download={a.filename}
            className="flex items-center gap-1 rounded-md border border-line bg-panel px-2 py-1 text-xs"
          >
            <FileText className="size-3.5 text-mute" aria-hidden />
            <span className="max-w-48 truncate">{a.filename}</span>
            <span className="text-mute">{t("attach.kb", { value: formatNumber(a.size / 1024, i18n.language, 0) })}</span>
          </a>
        ),
      )}
      {open && <PictureViewer pic={open} alt={open.filename} editing={false} onClose={() => setOpen(null)} />}
    </div>
  );
}
