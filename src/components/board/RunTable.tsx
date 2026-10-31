// The chosen runs side by side on the training board: settings, final numbers, quick test, time
// and graphics memory. A click on a column title sorts by it; a setting that is not the same in
// every run is marked (what changed between them); the run with the lowest validation loss is
// marked best.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { BoardRun } from "@/api/board";
import { quickTestPoor } from "@/api/myai";
import { Pill } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { formatDuration } from "@/lib/trainingLive";

export interface RunRow {
  key: string;
  run: BoardRun;
  color: string;
  live: boolean;
}

type Value = string | number | null;

interface Column {
  id: string;
  /** what it is sorted by (and compared by, for settings) */
  value: (r: BoardRun) => Value;
  /** a setting: marked when the chosen runs differ in it */
  setting?: boolean;
}

const cfg = (r: BoardRun, k: string): Value => {
  const v = r.config?.[k];
  return typeof v === "number" || typeof v === "string" ? v : null;
};

const COLUMNS: Column[] = [
  { id: "run", value: (r) => `${r.ai_name} ${r.run}` },
  { id: "status", value: (r) => r.status },
  { id: "base", value: (r) => r.base_model, setting: true },
  { id: "method", value: (r) => (r.method ?? "sft").toUpperCase(), setting: true },
  { id: "epochs", value: (r) => cfg(r, "epochs"), setting: true },
  { id: "length", value: (r) => cfg(r, "max_seq_length"), setting: true },
  { id: "lora", value: (r) => cfg(r, "lora_r"), setting: true },
  { id: "lr", value: (r) => cfg(r, "learning_rate"), setting: true },
  {
    id: "batch",
    value: (r) => (typeof r.config?.batch_size === "number" && typeof r.config?.grad_accum === "number" ? r.config.batch_size * r.config.grad_accum : null),
    setting: true,
  },
  { id: "data", value: (r) => r.snapshot?.["train.jsonl"]?.sha256 ?? null, setting: true },
  { id: "trainLoss", value: (r) => r.metrics.train_loss ?? null },
  { id: "evalLoss", value: (r) => r.metrics.eval_loss ?? null },
  { id: "quick", value: (r) => (r.quick_test ? r.quick_test.good / Math.max(1, r.quick_test.total) : null) },
  { id: "eval", value: (r) => (r.eval ? r.eval.good / Math.max(1, r.eval.answers) : null) },
  { id: "time", value: (r) => r.measured?.seconds ?? null },
  { id: "vram", value: (r) => r.measured?.vram_peak_bytes ?? null },
];

/** Missing values last, whichever way it is sorted. */
function compare(a: Value, b: Value): number {
  if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1;
  return typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b));
}

export function RunTable({ rows }: { rows: RunRow[] }) {
  const { t, i18n } = useTranslation();
  const [sort, setSort] = useState<{ id: string; desc: boolean } | null>(null);
  const num = (v: unknown, digits = 3) => (typeof v === "number" ? formatNumber(v, i18n.language, digits) : "–");
  // the settings the chosen runs do not share
  const differs = new Set(
    COLUMNS.filter((c) => c.setting && rows.length > 1 && new Set(rows.map((r) => String(c.value(r.run)))).size > 1).map((c) => c.id),
  );
  const finished = rows.filter((r) => r.run.metrics.eval_loss != null);
  const best = finished.length > 1 ? finished.reduce((a, b) => ((b.run.metrics.eval_loss as number) < (a.run.metrics.eval_loss as number) ? b : a)).key : null;
  const column = sort && COLUMNS.find((c) => c.id === sort.id);
  const sorted = column
    ? [...rows].sort((a, b) => {
        const va = column.value(a.run);
        const vb = column.value(b.run);
        if (va == null || vb == null) return compare(va, vb);
        return sort.desc ? compare(vb, va) : compare(va, vb);
      })
    : rows;
  const cell = (id: string, extra = "") => `px-2.5 py-1.5 ${differs.has(id) ? "font-semibold text-acc" : ""} ${extra}`;

  const content = (id: string, r: BoardRun, live: boolean) => {
    switch (id) {
      case "status":
        return live ? t("board.live") : t(`myai.runStatus.${r.status}`);
      case "base":
        return r.base_model ?? "–";
      case "method":
        return (r.method ?? "sft").toUpperCase();
      case "epochs":
        return num(r.config?.epochs, 2);
      case "length":
        return num(r.config?.max_seq_length, 0);
      case "lora":
        return num(r.config?.lora_r, 0);
      case "lr":
        return typeof r.config?.learning_rate === "number" ? r.config.learning_rate.toExponential(1) : "–";
      case "batch":
        return typeof r.config?.batch_size === "number" && typeof r.config?.grad_accum === "number" ? r.config.batch_size * r.config.grad_accum : "–";
      case "data":
        // the rows trained on, and the start of their file's SHA-256: the same data has the same code
        return r.snapshot?.["train.jsonl"] ? `${r.snapshot["train.jsonl"].rows} · ${r.snapshot["train.jsonl"].sha256.slice(0, 8)}` : "–";
      case "trainLoss":
        return (
          <>
            {num(r.metrics.train_loss)}
            {r.memorized && (
              <Pill tone="warn" className="ms-1" title={t("myai.risks.memorizedHint")}>
                {t("board.memorized")}
              </Pill>
            )}
          </>
        );
      case "evalLoss":
        return num(r.metrics.eval_loss);
      case "quick":
        return r.quick_test ? (
          <span className={quickTestPoor(r.quick_test) ? "text-warn" : "text-ok"}>
            {r.quick_test.good}/{r.quick_test.total}
            {r.quick_test.grade != null && ` · ${t("grade.short", { score: r.quick_test.grade })}`}
          </span>
        ) : (
          "–"
        );
      case "eval":
        return r.eval
          ? t("board.evalValue", { good: r.eval.good, answers: r.eval.answers, auto: r.eval.auto != null ? formatNumber(r.eval.auto * 100, i18n.language, 0) : "–" })
          : "–";
      case "time":
        return r.measured?.seconds != null ? formatDuration(r.measured.seconds) : "–";
      case "vram":
        return r.measured?.vram_peak_bytes != null ? `${num(r.measured.vram_peak_bytes / 1024 ** 3, 2)} GB` : "–";
      default:
        return null;
    }
  };

  return (
    <div className="grid gap-1">
      <div className="overflow-x-auto rounded-lg border border-line bg-panel">
        <table className="w-full min-w-[1200px] text-left text-[12.5px]">
          <thead className="text-mute">
            <tr>
              {COLUMNS.map((c) => (
                <th key={c.id} className="px-2.5 py-1.5 font-normal" aria-sort={sort?.id === c.id ? (sort.desc ? "descending" : "ascending") : undefined}>
                  <button
                    type="button"
                    className={`hover:text-ink ${differs.has(c.id) ? "text-acc" : ""}`}
                    onClick={() => setSort(sort?.id === c.id ? (sort.desc ? null : { id: c.id, desc: true }) : { id: c.id, desc: false })}
                  >
                    {t(`board.table.${c.id}`)}
                    {sort?.id === c.id ? (sort.desc ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ key, run: r, color, live }) => (
              <tr key={key} className="border-t border-line align-top">
                <td className="px-2.5 py-1.5">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: color }} />
                    <span className="wrap-anywhere">
                      <span className="font-semibold">{r.ai_name}</span> · {r.run}
                    </span>
                    {key === best && (
                      <Pill tone="ok" title={t("board.bestHint")}>
                        {t("board.best")}
                      </Pill>
                    )}
                  </span>
                </td>
                {COLUMNS.slice(1).map((c) => (
                  <td
                    key={c.id}
                    className={cell(c.id, ["status", "base", "method"].includes(c.id) ? "wrap-anywhere" : "tabular-nums")}
                    title={c.id === "data" ? (r.snapshot?.["train.jsonl"]?.sha256 ?? "") : c.id === "batch" ? t("board.batchHint") : undefined}
                  >
                    {content(c.id, r, live)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {differs.size > 0 && <p className="text-xs text-mute wrap-anywhere">{t("board.differs")}</p>}
    </div>
  );
}
