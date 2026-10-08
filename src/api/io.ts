import { api } from "./client";

/** A file produced by the backend; the browser saves it. Nothing is uploaded anywhere. */
export interface FilePayload {
  filename: string;
  mime: string;
  content: string;
}

export interface ShareOptions {
  format: "html" | "md";
  scope: "all" | "selected";
  message_ids: string[];
  include_system: boolean;
  include_versions: boolean;
  show_meta: boolean;
  redact: boolean;
  include_images: boolean;
  strip_image_metadata: boolean;
}

export const exportChat = (id: string, format: "json" | "md") =>
  api<FilePayload>(`/api/chats/${id}/export?format=${format}`);

export const exportAll = () => api<FilePayload>("/api/export/all");

/** JSON from this app or the old logger, or this app's Markdown / HTML (named by `filename`). */
export const importChats = (text: string, filename = "") =>
  api<{ imported: number; skipped: number }>(`/api/import?filename=${encodeURIComponent(filename)}`, {
    method: "POST",
    body: text,
  });

export const shareChat = (id: string, opts: ShareOptions) =>
  api<FilePayload>(`/api/chats/${id}/share`, { method: "POST", body: JSON.stringify(opts) });

export function saveFile(file: FilePayload) {
  const url = URL.createObjectURL(new Blob([file.content], { type: `${file.mime};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
