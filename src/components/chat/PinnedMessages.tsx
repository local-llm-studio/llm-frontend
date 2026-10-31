// Pinned messages of this chat, in a strip under the header: a click scrolls to the message,
// ✕ unpins it. Only messages on the shown branch are listed.
import { Pin, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Message } from "@/api/types";

const PREVIEW = 80; // characters of each pinned message shown

export function PinnedMessages({ messages, onUnpin }: { messages: Message[]; onUnpin: (id: string) => void }) {
  const { t } = useTranslation();
  const pinned = messages.filter((m) => m.pinned);
  if (!pinned.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 border-b border-line bg-panel px-[18px] py-1.5 text-xs" role="region" aria-label={t("pin.title")}>
      <Pin aria-hidden className="size-3.5 text-mute" />
      {pinned.map((m) => {
        const text = m.content.replace(/\s+/g, " ").trim();
        return (
          <span key={m.id} className="flex max-w-80 items-center rounded-md border border-line bg-bg">
            <button
              type="button"
              className="truncate px-2 py-0.5 text-left hover:text-acc"
              title={m.pin_note ? `${m.pin_note} · ${t("pin.go")}` : t("pin.go")}
              onClick={() => document.getElementById(`msg-${m.id}`)?.scrollIntoView?.({ block: "start", behavior: "smooth" })}
            >
              {text.length > PREVIEW ? `${text.slice(0, PREVIEW)}…` : text}
            </button>
            <button type="button" className="px-1 text-mute hover:text-ink" aria-label={t("pin.unpin")} onClick={() => onUnpin(m.id)}>
              <X aria-hidden className="size-3.5" />
            </button>
          </span>
        );
      })}
    </div>
  );
}
