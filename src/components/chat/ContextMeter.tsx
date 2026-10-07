import { useTranslation } from "react-i18next";
import type { Message } from "@/api/types";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export const WARN_RATIO = 0.8;

/**
 * Tokens the chat uses now. Exact when the last reply reported token counts (prompt plus
 * completion); otherwise a rough estimate from the text (about 4 characters per token),
 * shown with "≈".
 */
export function contextUsage(messages: Message[]): { tokens: number; exact: boolean } {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role === "assistant" && m.prompt_tokens != null) {
      return { tokens: m.prompt_tokens + (m.completion_tokens ?? 0), exact: true };
    }
  }
  const chars = messages.reduce((n, m) => n + m.content.length, 0);
  return { tokens: Math.ceil(chars / 4), exact: false };
}

export function ContextMeter({ messages, limit }: { messages: Message[]; limit: number | null }) {
  const { t, i18n } = useTranslation();
  const { tokens, exact } = contextUsage(messages);
  const fmt = (n: number) => (n >= 1000 ? `${formatNumber(n / 1000, i18n.language)}k` : formatNumber(n, i18n.language, 0));
  const used = (exact ? "" : "≈") + fmt(tokens);
  const ratio = limit ? tokens / limit : 0;
  const level = ratio >= 1 ? "over" : ratio >= WARN_RATIO ? "near" : "ok";

  return (
    <div>
      <div className="flex justify-between gap-2 text-[12.5px] text-mute">
        <span>{t("panel.contextUsed")}</span>
        <span>{limit ? `${used} / ${fmt(limit)}` : used}</span>
      </div>
      {limit ? (
        <div
          className={cn("h-2 overflow-hidden rounded-full bg-line")}
          role="meter"
          aria-label={t("panel.contextUsed")}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(tokens, limit)}
        >
          <i
            className={cn("block h-full", level === "ok" ? "bg-acc" : "bg-warn")}
            style={{ width: `${Math.min(100, ratio * 100)}%` }}
          />
        </div>
      ) : (
        <p className="text-[12.5px] text-mute wrap-anywhere">{t("panel.contextLimitUnknown")}</p>
      )}
      {level !== "ok" && (
        <p role="status" className="mt-1 text-[12.5px] text-warn wrap-anywhere">
          {t(level === "over" ? "panel.contextOver" : "panel.contextNear")}
        </p>
      )}
    </div>
  );
}
