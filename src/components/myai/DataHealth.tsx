// The AI's training data as a whole, before training: how much there is, the language of the
// answers, how long they are, questions asked twice or almost the same, answers too short to teach
// anything, and what to do about it. Counted from the source files as they are now.
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api } from "@/api/client";
import type { MyAI } from "@/api/myai";
import { Card, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";

interface Health {
  rows: number;
  truncated: boolean;
  languages: Record<"lo" | "th" | "en" | "other", number>;
  lengths: Record<string, number>;
  files: Record<string, number>;
  repeated: number;
  near: { checked: boolean; count: number; examples: { a: string; b: string }[] };
  short: { count: number; examples: string[] };
  tips: { code: "few_rows" | "few_lao" | "repeats" | "short"; [k: string]: string | number }[];
}

const LANG_COLORS: Record<string, string> = { lo: "var(--ok)", th: "var(--warn)", en: "var(--acc)", other: "var(--mute)" };

export function DataHealth({ ai }: { ai: MyAI }) {
  const { t, i18n } = useTranslation();
  const health = useQuery({ queryKey: ["myai", ai.id, "health"], queryFn: () => api<Health>(`/api/myai/${ai.id}/dataset/health`) });
  const h = health.data;
  // nothing yet, or not this shape (an older app server): no card
  if (!h || typeof h.rows !== "number" || h.rows === 0 || !h.languages || !h.lengths || !h.near || !h.short) return null;
  const n = (v: number) => formatNumber(v, i18n.language, 0);
  const pct = (v: number) => `${Math.round((v / Math.max(1, h.rows)) * 100)}%`;
  return (
    <Card className="mb-4 grid gap-2 text-[12.5px]" aria-label={t("health.title")}>
      <CardTitle>{t("health.title")}</CardTitle>
      <p className="wrap-anywhere">
        {t("health.rows", { rows: n(h.rows), files: Object.keys(h.files).length })}
        {h.truncated && <span className="text-mute"> {t("health.truncated")}</span>}
      </p>
      <div className="grid gap-1">
        <span className="text-mute">{t("health.languages")}</span>
        <div className="flex h-3 overflow-hidden rounded" role="img" aria-label={t("health.languages")}>
          {(["lo", "th", "en", "other"] as const).map((l) =>
            h.languages[l] ? <span key={l} style={{ width: pct(h.languages[l]), background: LANG_COLORS[l] }} title={`${t(`quickTest.lang.${l}`)} ${h.languages[l]}`} /> : null,
          )}
        </div>
        <span className="flex flex-wrap gap-x-3 text-xs text-mute">
          {(["lo", "th", "en", "other"] as const).map((l) => (
            <span key={l} className="flex items-center gap-1">
              <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: LANG_COLORS[l] }} />
              {t(`quickTest.lang.${l}`)} {n(h.languages[l])} ({pct(h.languages[l])})
            </span>
          ))}
        </span>
      </div>
      <div className="grid gap-0.5">
        <span className="text-mute">{t("health.lengths")}</span>
        <span className="flex flex-wrap gap-x-3 text-xs">
          {Object.entries(h.lengths).map(([label, count]) => (
            <span key={label}>
              {label}: {n(count)}
            </span>
          ))}
        </span>
      </div>
      <p className="wrap-anywhere">
        {t("health.repeats", { repeated: n(h.repeated), near: h.near.checked ? n(h.near.count) : "?" })}
        {h.short.count > 0 && ` · ${t("health.short", { count: h.short.count })}`}
      </p>
      {h.near.examples.length > 0 && (
        <ul className="grid gap-0.5 text-xs text-mute">
          {h.near.examples.map((e, i) => (
            <li key={i} className="wrap-anywhere">
              “{e.a}” ≈ “{e.b}”
            </li>
          ))}
        </ul>
      )}
      {h.tips.length > 0 && (
        <ul className="grid list-disc gap-0.5 ps-5">
          {h.tips.map((tip) => (
            <li key={tip.code} className="text-warn wrap-anywhere">
              {t(`health.tips.${tip.code}`, tip)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
