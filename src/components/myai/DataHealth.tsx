// The AI's training data as a whole, before training: how much there is, the language of the
// answers, how long they are, questions asked twice or almost the same, answers too short to teach
// anything, and what to do about it. Counted from the source files as they are now.
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import { type MyAI, useBaseModels } from "@/api/myai";
import { trainBaseOf } from "@/components/myai/BaseModelPicker";
import { useRestoreBackup } from "@/components/myai/DataBackups";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

interface Health {
  rows: number;
  truncated: boolean;
  languages: Record<"lo" | "th" | "en" | "other", number>;
  lengths: Record<string, number>;
  files: Record<string, number>;
  repeated: number;
  duplicates?: number; // the whole conversation the same as one before it
  near: { checked: boolean; count: number; examples: { a: string; b: string }[] };
  short: { count: number; examples: string[] };
  tips: { code: "few_rows" | "few_lao" | "repeats" | "short"; [k: string]: string | number }[];
}

interface Tokens {
  base: string;
  max_length: number;
  rows: number;
  over: number;
  p50: number;
  p95: number;
  max: number;
  examples: { file: string; tokens: number; question: string }[];
}

/** Real token lengths with the base model's own tokenizer (from the download cache, in the
 * training environment): the rows training would cut off at this length. */
function TokenCount({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const bases = (useBaseModels().data ?? []).filter((m) => m.downloaded_bytes);
  const [base, setBase] = useState(trainBaseOf(ai));
  const [length, setLength] = useState(512);
  const count = useMutation({
    mutationFn: () => api<Tokens>(`/api/myai/${ai.id}/dataset/tokens`, { method: "POST", body: JSON.stringify({ base_model: base, max_seq_length: length }) }),
  });
  const r = count.data;
  return (
    <div className="grid gap-1 border-t border-line pt-2">
      <div className="flex flex-wrap items-center gap-2" title={t("tokens.hint")}>
        <span>{t("tokens.label")}</span>
        <Select className="max-w-64" aria-label={t("tokens.base")} value={base} onChange={(e) => setBase(e.target.value)}>
          {[...new Set([base, ...bases.map((m) => m.repo)])].filter(Boolean).map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </Select>
        <Input type="number" className="w-24" min={64} max={32768} aria-label={t("tokens.length")} value={length} onChange={(e) => setLength(Number(e.target.value))} />
        <Button size="sm" disabled={!base || count.isPending} onClick={() => count.mutate()}>
          {count.isPending ? t("tokens.running") : t("tokens.button")}
        </Button>
      </div>
      {count.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, count.error)}</p>}
      {r && (
        <div role="status" className="grid gap-0.5">
          <span className={r.over ? "text-warn wrap-anywhere" : "text-ok wrap-anywhere"}>
            {t("tokens.result", { over: r.over, rows: r.rows, length: r.max_length, p50: r.p50, p95: r.p95, max: r.max })}
          </span>
          {r.examples.map((e, i) => (
            <span key={i} className="text-xs text-mute wrap-anywhere">
              {e.file}: {e.tokens} · “{e.question}”
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/** Remove the conversations that are exactly the same as one before them (the first is kept). */
function RemoveRepeats({ ai, count }: { ai: MyAI; count: number }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const dedupe = useMutation({
    mutationFn: () => api<{ removed: number; backup: string | null }>(`/api/myai/${ai.id}/dataset/dedupe`, { method: "POST" }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["myai", ai.id] }),
  });
  const undo = useRestoreBackup(ai.id);
  const backup = dedupe.data?.backup;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {count > 0 && (
        <Button size="sm" disabled={dedupe.isPending} title={t("dedupe.hint")} onClick={() => dedupe.mutate()}>
          {t("dedupe.button", { count })}
        </Button>
      )}
      {dedupe.data && !undo.isSuccess && (
        <span role="status" className="text-ok">
          {t("dedupe.done", { count: dedupe.data.removed })}
        </span>
      )}
      {backup && !undo.isSuccess && (
        <Button size="sm" disabled={undo.isPending} title={t("dedupe.undoHint")} onClick={() => undo.mutate(backup)}>
          {t("dedupe.undo")}
        </Button>
      )}
      {undo.isSuccess && (
        <span role="status" className="text-ok">
          {t("dedupe.undone")}
        </span>
      )}
      {undo.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, undo.error)}</span>}
      {dedupe.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, dedupe.error)}</span>}
    </div>
  );
}

function HealthTile({ label, value, tone }: { label: string; value: string; tone?: "ok" | "warn" }) {
  return (
    <div className="grid gap-0.5 rounded-lg bg-panel-2 px-3 py-2">
      <span className="text-xs text-mute">{label}</span>
      <span className={tone === "warn" ? "text-lg font-semibold text-warn tabular-nums" : tone === "ok" ? "text-lg font-semibold text-ok tabular-nums" : "text-lg font-semibold tabular-nums"}>
        {value}
      </span>
    </div>
  );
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
      {/* the numbers that matter, at a glance */}
      <div className="grid grid-cols-2 gap-2 min-[700px]:grid-cols-4">
        <HealthTile label={t("healthTiles.rows")} value={n(h.rows)} />
        <HealthTile label={t("healthTiles.lao")} value={pct(h.languages.lo)} tone={h.languages.lo * 2 < h.rows ? "warn" : "ok"} />
        <HealthTile label={t("healthTiles.repeats")} value={n(h.repeated + (h.near.checked ? h.near.count : 0))} tone={h.repeated + h.near.count > 0 ? "warn" : "ok"} />
        <HealthTile label={t("healthTiles.short")} value={n(h.short.count)} tone={h.short.count > 0 ? "warn" : "ok"} />
      </div>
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
      <RemoveRepeats ai={ai} count={h.duplicates ?? 0} />
      {h.tips.length > 0 && (
        <ul className="grid list-disc gap-0.5 ps-5">
          {h.tips.map((tip) => (
            <li key={tip.code} className="text-warn wrap-anywhere">
              {t(`health.tips.${tip.code}`, tip)}
            </li>
          ))}
        </ul>
      )}
      <TokenCount ai={ai} />
    </Card>
  );
}
