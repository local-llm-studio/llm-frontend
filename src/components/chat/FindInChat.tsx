// Find in this chat (Ctrl+F): the messages that hold the words, one at a time, scrolled to and
// outlined; Enter / Shift+Enter go to the next / previous, Escape closes it.
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Message } from "@/api/types";
import { Input } from "@/components/ui/input";

const MARK = ["ring-2", "ring-acc", "rounded-md"]; // the outline of the message found

/** The ids of the messages that hold the text (case and spacing aside), in chat order. */
export function findMatches(messages: Pick<Message, "id" | "content">[], query: string): string[] {
  const q = query.trim().toLocaleLowerCase();
  if (!q) return [];
  return messages.filter((m) => m.content.toLocaleLowerCase().includes(q)).map((m) => m.id);
}

export function FindInChat({ messages, onClose }: { messages: Pick<Message, "id" | "content">[]; onClose: () => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const matches = findMatches(messages, query);
  const current = matches.length ? matches[Math.min(index, matches.length - 1)] : null;

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (!current) return;
    const el = document.getElementById(`msg-${current}`);
    el?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    el?.classList.add(...MARK);
    return () => el?.classList.remove(...MARK);
  }, [current]);

  const go = (step: number) => matches.length && setIndex((i) => (Math.min(i, matches.length - 1) + step + matches.length) % matches.length);
  return (
    <div className="flex items-center gap-1.5 border-b border-line bg-panel px-[18px] py-1.5" role="search" aria-label={t("find.label")}>
      <Input
        ref={input}
        type="search"
        className="h-8 max-w-72 flex-1"
        aria-label={t("find.label")}
        placeholder={t("find.placeholder")}
        value={query}
        onChange={(e) => (setQuery(e.target.value), setIndex(0))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            go(e.shiftKey ? -1 : 1);
          }
          if (e.key === "Escape") onClose();
        }}
      />
      <span className="min-w-14 text-xs text-mute tabular-nums" role="status">
        {query.trim() ? (matches.length ? `${Math.min(index, matches.length - 1) + 1}/${matches.length}` : t("find.none")) : ""}
      </span>
      <button type="button" className="rounded p-1 hover:bg-acc-soft disabled:opacity-40" aria-label={t("find.previous")} disabled={!matches.length} onClick={() => go(-1)}>
        <ChevronUp aria-hidden className="size-4" />
      </button>
      <button type="button" className="rounded p-1 hover:bg-acc-soft disabled:opacity-40" aria-label={t("find.next")} disabled={!matches.length} onClick={() => go(1)}>
        <ChevronDown aria-hidden className="size-4" />
      </button>
      <button type="button" className="rounded p-1 hover:bg-acc-soft" aria-label={t("common.close")} onClick={onClose}>
        <X aria-hidden className="size-4" />
      </button>
    </div>
  );
}
