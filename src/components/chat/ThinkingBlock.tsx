import { ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/lib/format";
import { Markdown } from "./Markdown";

/** The time, updated every second while `on` (the live thinking count). */
function useNow(on: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

/** Characters kept for the live preview; enough for its three lines in any language. */
const PREVIEW_CHARS = 600;

/** The model's thinking above its answer. While the model thinks, only its last lines show (the
 * top fades out, like LM Studio); the arrow opens all of it. Folded once the answer starts. The
 * time is the one the backend measured. */
export function ThinkingBlock({
  text,
  ms,
  live,
  since,
}: {
  text: string;
  ms: number | null | undefined;
  live: boolean;
  /** When the thinking started (Date.now()), for the live count of seconds. */
  since?: number | null;
}) {
  const { t, i18n } = useTranslation();
  const now = useNow(live && since != null);
  const [open, setOpen] = useState(false);
  // fold again when the answer starts, even if it was opened while thinking
  const [wasLive, setWasLive] = useState(live);
  if (wasLive !== live) {
    setWasLive(live);
    if (!live) setOpen(false);
  }

  const label = live
    ? since != null
      ? t("message.thinkingFor", { value: Math.max(0, Math.floor((now - since) / 1000)) })
      : t("message.thinking")
    : ms != null
      ? t("message.thoughtFor", { value: formatNumber(ms / 1000, i18n.language) })
      : t("message.thoughts");
  return (
    <div className="mb-2">
      <details className="group/think" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded text-mute select-none hover:text-ink [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 transition-transform group-open/think:rotate-90 motion-reduce:transition-none" />
          <span className={live ? "motion-safe:animate-pulse" : undefined}>{label}</span>
        </summary>
        <div className="mt-1.5 ml-2 grid gap-1.5 border-l-2 border-line pl-3 text-mute">
          {/* while streaming, plain text avoids re-parsing Markdown on every piece */}
          {live ? (
            <div className="max-h-72 overflow-auto whitespace-pre-wrap wrap-anywhere">{text}</div>
          ) : (
            <div className="wrap-anywhere">
              <Markdown text={text} />
            </div>
          )}
          <p className="text-xs wrap-anywhere">{t("message.thinkingNote")}</p>
        </div>
      </details>
      {live && !open && (
        // the last lines only: the column is bottom-aligned, so older lines leave at the top;
        // hidden from screen readers (the opened box has the whole text)
        <div
          aria-hidden
          data-testid="thinking-preview"
          className="mt-1 ml-2 flex max-h-[4.5em] flex-col justify-end overflow-hidden border-l-2 border-line pl-3 text-mute mask-[linear-gradient(to_bottom,transparent,black_70%)]"
        >
          <div className="whitespace-pre-wrap wrap-anywhere">{text.slice(-PREVIEW_CHARS)}</div>
        </div>
      )}
    </div>
  );
}
