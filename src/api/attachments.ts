import { useQuery } from "@tanstack/react-query";
import { ApiError, api } from "./client";

/** A file or image on a message (or waiting in the composer). */
export interface AttachmentInfo {
  id: string;
  message_id: string | null;
  kind: "image" | "document";
  filename: string;
  mime: string;
  size: number;
  /** Characters of text extracted from a document. */
  text_chars: number;
}

export const ATTACH_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.json,.py,.js,.ts,.tsx,.java,.c,.cpp,.cs,.go,.rs,.sql,.html,.css,.xml,.yaml,.yml";

export const attachmentUrl = (id: string) => `/api/attachments/${id}`;

/** Sends the file as the raw body; the server checks its type and extracts document text. */
export async function uploadAttachment(file: File): Promise<AttachmentInfo> {
  const res = await fetch(`/api/attachments?filename=${encodeURIComponent(file.name)}`, { method: "POST", body: file }).catch(
    () => {
      throw new ApiError("NETWORK");
    },
  );
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error?.code ?? "UNKNOWN", data?.error?.params ?? { code: res.status }, res.status);
  return data as AttachmentInfo;
}

export const deleteAttachment = (id: string) => api(`/api/attachments/${id}`, { method: "DELETE" });

/** Whether the chat's model can see images. */
export function useVision(chatId: string | null, model: string | null) {
  return useQuery({
    queryKey: ["vision", chatId, model],
    queryFn: () => api<{ available: boolean; reason: string | null }>(`/api/chats/${chatId}/vision`),
    enabled: !!chatId && !!model,
    retry: false,
  });
}
