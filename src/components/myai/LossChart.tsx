import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { LossPoint } from "@/api/myai";
import { Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

/** What the chart draws: the losses, or one of the trainer's other numbers. */
type Metric = "loss" | "learning_rate" | "grad_norm";
const METRICS: Metric[] = ["loss", "learning_rate", "grad_norm"];

const HEIGHT = 180;
const PAD = { top: 8, right: 12, bottom: 22, left: 44 };

/** Rounded upper bound and tick step for the loss axis (starts at 0, 4-5 ticks). */
export function lossTicks(max: number): number[] {
  if (!(max > 0)) return [0, 1];
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const ticks = [];
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Number(v.toPrecision(6)));
  return ticks;
}

/** The element's width, followed while it changes. A callback ref, so it also works when the
 * element first appears after the "empty" message. */
function useWidth<T extends HTMLElement>() {
  const [width, setWidth] = useState(0);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: T | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver === "undefined") return; // jsdom
    observer.current = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.current.observe(el);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);
  return [ref, width] as const;
}

/** Training and validation loss per step, as the trainer reported them (no smoothing); or the
 * learning rate or gradient norm. Saved checkpoints are marked on the step axis. */
export function LossChart({
  history,
  maxSteps,
  checkpoints = [],
  bestStep = null,
}: {
  history: LossPoint[];
  maxSteps: number | null;
  checkpoints?: number[];
  bestStep?: number | null;
}) {
  const { t, i18n } = useTranslation();
  const [ref, measured] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const [metric, setMetric] = useState<Metric>("loss");
  const key = metric === "loss" ? "loss" : metric;
  const train = history.filter((p) => p[key] != null).map((p) => ({ ...p, loss: p[key] as number }));
  const evals = metric === "loss" ? history.filter((p): p is LossPoint & { eval_loss: number } => p.eval_loss != null) : [];
  const fmt = (v: number) => (metric === "learning_rate" ? v.toExponential(2) : formatNumber(v, i18n.language, 3));
  const has = (m: Metric) => m === "loss" || history.some((p) => p[m] != null);

  if (metric === "loss" && train.length === 0 && evals.length === 0) {
    return <p className="text-mute wrap-anywhere">{t("myai.chart.empty")}</p>;
  }
  const seriesName = metric === "loss" ? t("myai.chart.train") : t(`myai.chart.metrics.${metric}`);

  const width = Math.max(measured, 240);
  const lastStep = history.reduce((m, p) => Math.max(m, p.step), 0);
  const xMax = Math.max(maxSteps && maxSteps > 0 ? maxSteps : 0, lastStep, 1);
  const ticks = lossTicks(Math.max(...train.map((p) => p.loss), ...evals.map((p) => p.eval_loss)));
  const yMax = ticks[ticks.length - 1];
  const plotW = width - PAD.left - PAD.right;
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const x = (step: number) => PAD.left + (step / xMax) * plotW;
  const y = (v: number) => PAD.top + plotH - (v / yMax) * plotH;
  const path = (pts: { step: number; v: number }[]) => pts.map((p, i) => `${i ? "L" : "M"}${x(p.step).toFixed(1)},${y(p.v).toFixed(1)}`).join("");

  // hover: the reported point closest to the pointer's step
  const steps = [...new Set(history.map((p) => p.step))].sort((a, b) => a - b);
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const step = ((e.clientX - box.left - PAD.left) / plotW) * xMax;
    let best = steps[0];
    for (const s of steps) if (Math.abs(s - step) < Math.abs(best - step)) best = s;
    setHover(best);
  };
  const hTrain = hover != null ? train.find((p) => p.step === hover) : undefined;
  const hEval = hover != null ? evals.find((p) => p.step === hover) : undefined;
  const tipLeft = hover != null && x(hover) > width / 2;

  const latest = train[train.length - 1];
  const latestEval = evals[evals.length - 1];
  const summary = t("myai.chart.summary", {
    step: lastStep,
    loss: latest ? fmt(latest.loss) : "-",
    eval: latestEval ? fmt(latestEval.eval_loss) : "-",
  });

  return (
    <figure className="grid gap-1.5" aria-label={t("myai.chart.title")}>
      <figcaption className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <Select aria-label={t("myai.chart.show")} value={metric} onChange={(e) => (setMetric(e.target.value as Metric), setHover(null))}>
          {METRICS.filter(has).map((m) => (
            <option key={m} value={m}>
              {t(`myai.chart.metrics.${m}`)}
            </option>
          ))}
        </Select>
        {train.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-0.5 w-4 rounded bg-series-1" />
            {seriesName}
          </span>
        )}
        {checkpoints.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-2.5 w-0.5 bg-mute" />
            {t("myai.chart.checkpoint")}
          </span>
        )}
        {bestStep != null && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-2.5 w-1 bg-series-2" />
            {t("myai.chart.best", { step: bestStep })}
          </span>
        )}
        {evals.length > 0 && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block size-2 rounded-full bg-series-2" />
            {t("myai.chart.eval")}
          </span>
        )}
      </figcaption>
      <div ref={ref} className="relative">
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label={summary}
          className="block touch-none"
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeWidth={1} />
              <text x={PAD.left - 6} y={y(v)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--mute)">
                {metric === "learning_rate" ? (v === 0 ? "0" : v.toExponential(0)) : formatNumber(v, i18n.language, v < 1 && v > 0 ? 2 : 1)}
              </text>
            </g>
          ))}
          <text x={PAD.left} y={HEIGHT - 6} fontSize={11} fill="var(--mute)">
            {t("myai.chart.step", { step: 0 })}
          </text>
          <text x={width - PAD.right} y={HEIGHT - 6} textAnchor="end" fontSize={11} fill="var(--mute)">
            {t("myai.chart.step", { step: xMax })}
          </text>
          {checkpoints.map((s) => (
            <line
              key={`c${s}`}
              x1={x(s)}
              x2={x(s)}
              y1={PAD.top + plotH - 10}
              y2={PAD.top + plotH}
              stroke={s === bestStep ? "var(--series-2)" : "var(--mute)"}
              strokeWidth={s === bestStep ? 3 : 1.5}
            >
              <title>{s === bestStep ? t("myai.chart.best", { step: s }) : t("myai.chart.checkpointAt", { step: s })}</title>
            </line>
          ))}
          {train.length > 1 && (
            <path d={path(train.map((p) => ({ step: p.step, v: p.loss })))} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          )}
          {train.length === 1 && <circle cx={x(train[0].step)} cy={y(train[0].loss)} r={4} fill="var(--series-1)" />}
          {evals.length > 1 && (
            <path d={path(evals.map((p) => ({ step: p.step, v: p.eval_loss })))} fill="none" stroke="var(--series-2)" strokeWidth={2} strokeDasharray="5 3" />
          )}
          {evals.map((p) => (
            <circle key={p.step} cx={x(p.step)} cy={y(p.eval_loss)} r={4} fill="var(--series-2)" stroke="var(--panel)" strokeWidth={2} />
          ))}
          {hover != null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + plotH} stroke="var(--mute)" strokeWidth={1} />
              {hTrain && <circle cx={x(hover)} cy={y(hTrain.loss)} r={4} fill="var(--series-1)" stroke="var(--panel)" strokeWidth={2} />}
              {hEval && <circle cx={x(hover)} cy={y(hEval.eval_loss)} r={5} fill="var(--series-2)" stroke="var(--panel)" strokeWidth={2} />}
            </g>
          )}
        </svg>
        {hover != null && (hTrain || hEval) && (
          <div
            className="pointer-events-none absolute top-1 grid gap-0.5 rounded-md border border-line bg-panel px-2 py-1 text-xs shadow-sm"
            style={tipLeft ? { right: width - x(hover) + 8 } : { left: x(hover) + 8 }}
          >
            <span className="font-semibold">{t("myai.chart.step", { step: hover })}</span>
            {hTrain && (
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block h-0.5 w-3 rounded bg-series-1" />
                {seriesName} {fmt(hTrain.loss)}
              </span>
            )}
            {hEval && (
              <span className="flex items-center gap-1.5">
                <span aria-hidden className="inline-block size-2 rounded-full bg-series-2" />
                {t("myai.chart.eval")} {fmt(hEval.eval_loss)}
              </span>
            )}
          </div>
        )}
      </div>
      <p className="text-mute wrap-anywhere">
        {metric !== "loss" ? t(`myai.chart.metricHint.${metric}`) : evals.length > 0 ? t("myai.chart.hint") : t("myai.chart.noEval")}
      </p>
      <details>
        <summary className="cursor-pointer text-mute">{t("myai.chart.table")}</summary>
        <div className="max-h-48 overflow-auto">
          <table className="w-full max-[899px]:min-w-[560px] text-left text-xs tabular-nums">
            <thead>
              <tr>
                <th className="pr-3 font-semibold">{t("myai.chart.stepCol")}</th>
                <th className="pr-3 font-semibold">{seriesName}</th>
                <th className="font-semibold">{t("myai.chart.eval")}</th>
              </tr>
            </thead>
            <tbody>
              {steps.map((s) => {
                const tr = train.find((p) => p.step === s);
                const ev = evals.find((p) => p.step === s);
                return (
                  <tr key={s}>
                    <td className="pr-3">{s}</td>
                    <td className="pr-3">{tr ? fmt(tr.loss) : ""}</td>
                    <td>{ev ? fmt(ev.eval_loss) : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
