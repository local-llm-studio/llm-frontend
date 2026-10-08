import { FileText, Paperclip, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ATTACH_ACCEPT, type AttachmentInfo, attachmentUrl, deleteAttachment, uploadAttachment } from "@/api/attachments";
import { errorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

export interface PendingFile {
  key: string;
  name: string;
  state: "uploading" | "ready" | "error";
  info?: AttachmentInfo;
  error?: string;
  /** Local preview of an image (object URL), shown before it is sent. */
  preview?: string;
}

let counter = 0;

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

  const add = (list: FileList | File[]) => {
    for (const file of Array.from(list)) {
      const key = `f${++counter}`;
      const preview = file.type.startsWith("image/") ? URL.createObjectURL(file) : undefined;
      setFiles((fs) => [...fs, { key, name: file.name, state: "uploading", preview }]);
      uploadAttachment(file).then(
        (info) => setFiles((fs) => fs.map((f) => (f.key === key ? { ...f, state: "ready", info } : f))),
        (e) => setFiles((fs) => fs.map((f) => (f.key === key ? { ...f, state: "error", error: errorMessage(t, e) } : f))),
      );
    }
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

export function PendingChips({ files, onRemove }: { files: PendingFile[]; onRemove: (key: string) => void }) {
  const { t } = useTranslation();
  if (!files.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("attach.pending")}>
      {files.map((f) => (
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
      ))}
    </ul>
  );
}

/** Files on a sent message: image thumbnails, document chips (both open the stored file). */
export function MessageAttachments({ items }: { items: AttachmentInfo[] }) {
  const { t, i18n } = useTranslation();
  if (!items.length) return null;
  return (
    <div className="mb-1.5 flex flex-wrap gap-1.5" aria-label={t("attach.onMessage")}>
      {items.map((a) =>
        a.kind === "image" ? (
          <a key={a.id} href={attachmentUrl(a.id)} target="_blank" rel="noopener noreferrer" title={a.filename}>
            <img src={attachmentUrl(a.id)} alt={a.filename} className="max-h-40 max-w-60 rounded-md border border-line object-contain" />
          </a>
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
    </div>
  );
}
