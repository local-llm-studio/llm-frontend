// What a reply's prompt was made of (Phase 13): each part as a share of the provider's own prompt
// token count (measured in characters, so the split is an estimate; the total is the provider's).
import { useTranslation } from "react-i18next";
import type { PromptParts } from "@/api/types";
import { formatNumber } from "@/lib/format";

const ORDER = ["conversation", "attachments", "system", "memory", "corrections", "examples", "documents", "web", "style", "skill", "agent"];

export function promptShares(info: PromptParts, promptTokens: number | null): { part: string; chars: number; tokens: number | null }[] {
  const total = Object.values(info.parts).reduce((a, b) => a + b, 0);
  return ORDER.filter((p) => (info.parts[p] ?? 0) > 0)
    .map((p) => ({
      part: p,
      chars: info.parts[p],
      tokens: promptTokens && total ? Math.round((promptTokens * info.parts[p]) / total) : null,
    }))
    .sort((a, b) => b.chars - a.chars);
}

export function PromptBreakdown({ info, promptTokens }: { info: PromptParts; promptTokens: number | null }) {
  const { t, i18n } = useTranslation();
  const rows = promptShares(info, promptTokens);
  const max = Math.max(1, ...rows.map((r) => r.chars));
  const n = (v: number) => formatNumber(v, i18n.language, 0);
  return (
    <div className="mt-1.5 grid max-w-md gap-1 rounded-md border border-line bg-panel p-2 text-xs" aria-label={t("promptParts.title")}>
      <p className="font-semibold">{t("promptParts.title")}</p>
      <ul className="grid gap-1">
        {rows.map((r) => (
          <li key={r.part} className="grid grid-cols-[8rem_1fr_auto] items-center gap-2">
            <span className="truncate">{t(`promptParts.parts.${r.part}`)}</span>
            <span aria-hidden className="h-1.5 rounded-full bg-acc/70" style={{ width: `${Math.max(4, (r.chars / max) * 100)}%` }} />
            <span className="text-mute tabular-nums">
              {r.tokens != null ? t("promptParts.tokens", { value: n(r.tokens) }) : t("promptParts.chars", { value: n(r.chars) })}
            </span>
          </li>
        ))}
      </ul>
      {info.examples && info.examples.length > 0 && (
        <div className="grid gap-0.5">
          <p className="text-mute">{t("train16.examplesShown")}</p>
          <ul className="grid gap-0.5 ps-3">
            {info.examples.map((e, i) => (
              <li key={i} className="list-disc wrap-anywhere">
                {e.question}
              </li>
            ))}
          </ul>
        </div>
      )}
      {info.trimmed && <p className="text-warn wrap-anywhere">{t("promptParts.trimmed")}</p>}
      <p className="text-mute wrap-anywhere">
        {info.context ? t("promptParts.context", { value: n(info.context) }) : t("promptParts.noContext")} {t("promptParts.estimate")}
      </p>
    </div>
  );
}
