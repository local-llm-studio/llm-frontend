import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { formatNumber } from "@/lib/format";
import { Markdown } from "./Markdown";

/** The model's thinking above its answer. Open while the model thinks, folded once the answer
 * starts (the user can open it again). The time is the one the backend measured. */
export function ThinkingBlock({ text, ms, live }: { text: string; ms: number | null | undefined; live: boolean }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(live);
  // follow `live` when it changes (open while thinking, fold when the answer starts)
  const [wasLive, setWasLive] = useState(live);
  if (wasLive !== live) {
    setWasLive(live);
    setOpen(live);
  }

  const label = live
    ? t("message.thinking")
    : ms != null
      ? t("message.thoughtFor", { value: formatNumber(ms / 1000, i18n.language) })
      : t("message.thoughts");
  return (
    <details className="group/think mb-2" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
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
  );
}
