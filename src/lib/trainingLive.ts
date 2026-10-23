// What the Train panel shows while a run goes: time left, and whether the validation loss has
// turned up (overfitting). Only from the numbers the trainer reported.
import type { LossPoint } from "@/api/myai";

/** 75 -> "1:15", 3725 -> "1:02:05". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Seconds per step so far and the time left at that pace (null until a step is done). */
export function timeLeft(elapsed: number | null, step: number | null, maxSteps: number | null) {
  if (elapsed == null || !step || step <= 0 || !maxSteps) return null;
  const perStep = elapsed / step;
  return { perStep, left: Math.max(0, maxSteps - step) * perStep };
}

const RISE = 1.03; // the latest validation loss is 3% above its lowest: a rise, not noise

/** The validation loss went up from its lowest point while the training loss kept falling. */
export function overfitting(history: LossPoint[]): { bestStep: number; best: number; latest: number } | null {
  const evals = history.filter((p): p is LossPoint & { eval_loss: number } => p.eval_loss != null);
  if (evals.length < 3) return null;
  const best = evals.reduce((b, p) => (p.eval_loss < b.eval_loss ? p : b));
  const latest = evals[evals.length - 1];
  if (latest.step === best.step || latest.eval_loss < best.eval_loss * RISE) return null;
  const trainAt = (step: number) => {
    const before = history.filter((p) => p.loss != null && p.step <= step);
    return before.length ? before[before.length - 1].loss! : null;
  };
  const then = trainAt(best.step);
  const now = trainAt(latest.step);
  if (then == null || now == null || now >= then) return null;
  return { bestStep: best.step, best: best.eval_loss, latest: latest.eval_loss };
}
