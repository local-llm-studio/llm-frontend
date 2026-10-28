import type { LossPoint } from "@/api/myai";
import { formatNumber } from "@/lib/format";

/** What a chart of the training board shows. Some are measured as they are; gap and speed are
 * worked out from the measured points. */
export type BoardMetric =
  | "loss"
  | "eval_loss"
  | "gap"
  | "learning_rate"
  | "grad_norm"
  | "speed"
  | "tokens_per_sec"
  | "vram_used"
  | "gpu_util"
  | "gpu_temp"
  | "ram_used"
  | "disk_free";
export const BOARD_METRICS: BoardMetric[] = ["loss", "eval_loss", "gap", "learning_rate", "grad_norm", "speed", "tokens_per_sec", "vram_used", "gpu_util", "gpu_temp", "ram_used", "disk_free"];

/** The board's charts in folding groups, like W&B's sections: "both" is training and validation
 * loss on one chart (the validation line dashed). */
export type BoardChart = BoardMetric | "both";
export const BOARD_GROUPS: { id: "loss" | "training" | "system"; charts: BoardChart[] }[] = [
  { id: "loss", charts: ["both", "loss", "eval_loss", "gap"] },
  { id: "training", charts: ["learning_rate", "grad_norm", "speed", "tokens_per_sec"] },
  { id: "system", charts: ["vram_used", "gpu_util", "gpu_temp", "ram_used", "disk_free"] },
];

/** The horizontal axis: training steps, passes over the data, or minutes since the start. */
export type BoardAxis = "step" | "epoch" | "time";

export interface XY {
  x: number;
  y: number;
}

/** A point's position on the chosen axis, or null when the run did not report it. */
function xOf(p: LossPoint, axis: BoardAxis): number | null {
  if (axis === "step") return p.step;
  if (axis === "epoch") return p.epoch ?? null;
  return p.t != null ? p.t / 60 : null;
}

/** The axis value of every step, taken from the training points (evaluation points have only a
 * step: they get the epoch or time of the training point at or just before them). */
function axisOfStep(history: LossPoint[], axis: BoardAxis): (step: number) => number | null {
  if (axis === "step") return (s) => s;
  const known = history.filter((p) => xOf(p, axis) != null).map((p) => [p.step, xOf(p, axis) as number] as const);
  return (s) => {
    let found: number | null = null;
    for (const [step, v] of known) if (step <= s) found = v;
    return found;
  };
}

/** One run's points of a metric on an axis. */
/** The validation points of a run's curve: one per step. At the end the trainer loads its best
 * checkpoint and measures it again, logged at the last step: that repeat is the best checkpoint's
 * value, not a new point of the curve (drawn, it is a drop straight down at the end). */
export function evalPoints<T extends LossPoint>(history: T[]): (T & { eval_loss: number })[] {
  const seen = new Set<number>();
  return history.filter((p): p is T & { eval_loss: number } => {
    if (p.eval_loss == null || seen.has(p.step)) return false;
    seen.add(p.step);
    return true;
  });
}

export function series(history: LossPoint[], metric: BoardMetric, axis: BoardAxis): XY[] {
  const at = axisOfStep(history, axis);
  const out: XY[] = [];
  const push = (step: number, y: number | undefined | null) => {
    const x = at(step);
    if (x != null && y != null && Number.isFinite(y)) out.push({ x, y });
  };
  const train = history.filter((p) => p.loss != null);
  if (metric === "gap") {
    // validation loss minus the training loss just before it: growing means learning by heart
    for (const e of evalPoints(history)) {
      const before = [...train].reverse().find((p) => p.step <= e.step);
      if (before) push(e.step, e.eval_loss - (before.loss as number));
    }
  } else if (metric === "eval_loss") {
    for (const e of evalPoints(history)) push(e.step, e.eval_loss);
  } else if (metric === "speed") {
    // training steps per minute between two timed points
    const timed = train.filter((p) => p.t != null);
    for (let i = 1; i < timed.length; i++) {
      const dt = (timed[i].t as number) - (timed[i - 1].t as number);
      if (dt > 0) push(timed[i].step, ((timed[i].step - timed[i - 1].step) / dt) * 60);
    }
  } else if (metric === "tokens_per_sec") {
    // tokens trained on per second between two counted points: compares across runs and lengths
    const counted = train.filter((p) => p.t != null && p.tokens != null);
    for (let i = 1; i < counted.length; i++) {
      const dt = (counted[i].t as number) - (counted[i - 1].t as number);
      if (dt > 0) push(counted[i].step, ((counted[i].tokens as number) - (counted[i - 1].tokens as number)) / dt);
    }
  } else if (metric === "vram_used" || metric === "ram_used" || metric === "disk_free") {
    for (const p of train) push(p.step, p[metric] != null ? (p[metric] as number) / 1024 ** 3 : null);
  } else {
    for (const p of history) push(p.step, p[metric]);
  }
  return out.sort((a, b) => a.x - b.x);
}

/** TensorBoard's smoothing: an exponential moving average, debiased so the start is not pulled
 * towards zero. 0 leaves the points as they are. */
export function smooth(points: XY[], weight: number): XY[] {
  if (weight <= 0 || points.length < 2) return points;
  let last = 0;
  let n = 0;
  return points.map((p) => {
    last = last * weight + (1 - weight) * p.y;
    n++;
    return { x: p.x, y: last / (1 - weight ** n) };
  });
}

/** The runs' chart points as CSV: one row per run and step, every reported number. */
export function historyCsv(runs: { name: string; history: LossPoint[] }[]): string {
  const cols = ["step", "epoch", "t", "loss", "eval_loss", "learning_rate", "grad_norm", "vram_used", "gpu_util", "gpu_temp", "ram_used", "disk_free", "tokens"] as const;
  const quote = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const rows = [["run", ...cols].join(",")];
  for (const r of runs) for (const p of r.history) rows.push([quote(r.name), ...cols.map((c) => (p[c] ?? "").toString())].join(","));
  return rows.join("\n") + "\n";
}

const COLORS = 8;
export const runColor = (i: number) => `var(--run-${(i % COLORS) + 1})`;

/** How a metric's numbers are written on the chart. */
export function metricFormat(metric: BoardMetric, lang: string): (v: number) => string {
  if (metric === "learning_rate") return (v) => (v === 0 ? "0" : v.toExponential(1));
  if (metric === "vram_used" || metric === "ram_used" || metric === "disk_free") return (v) => `${formatNumber(v, lang, 2)} GB`;
  if (metric === "gpu_util") return (v) => `${formatNumber(v, lang, 0)}%`;
  if (metric === "gpu_temp") return (v) => `${formatNumber(v, lang, 0)}°C`;
  if (metric === "speed") return (v) => formatNumber(v, lang, 1);
  if (metric === "tokens_per_sec") return (v) => formatNumber(v, lang, 0);
  return (v) => formatNumber(v, lang, 3);
}

