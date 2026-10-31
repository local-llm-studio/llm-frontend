// A Windows notification (the browser's in the web version) when a training run scheduled for
// later has ended, or did not start: the user is often not on the training page at that time.
// Each outcome is told once (remembered in this browser).
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { type TrainJob, type TrainSchedule, useTrainSchedule, useTraining } from "@/api/myai";

const TOLD_KEY = "trainNotified";

/** What to tell about the scheduled run, or null: its key (told once) and the text's key. */
export function scheduleOutcome(s: TrainSchedule | null | undefined, job: TrainJob | null | undefined) {
  if (!s) return null;
  if (s.status === "missed" || s.status === "failed") return { key: `${s.at}:${s.status}`, text: `trainNotify.${s.status}` };
  if (s.status === "started" && job && job.run === s.run && job.ai_id === s.ai_id && ["finished", "failed", "stopped"].includes(job.status))
    return { key: `${s.at}:${s.run}:${job.status}`, text: `trainNotify.${job.status}` };
  return null;
}

/** Ask once for permission (web version; the desktop app allows its own page), when a run is scheduled. */
export function askToNotify() {
  if (typeof Notification !== "undefined" && Notification.permission === "default") void Notification.requestPermission();
}

function told(key: string): boolean {
  try {
    const all = JSON.parse(localStorage.getItem(TOLD_KEY) ?? "[]") as string[];
    if (all.includes(key)) return true;
    localStorage.setItem(TOLD_KEY, JSON.stringify([...all, key].slice(-20)));
  } catch {
    // no storage: it may be told again after a reload
  }
  return false;
}

export function TrainingNotifier() {
  const { t } = useTranslation();
  const schedule = useTrainSchedule().data?.schedule;
  const job = useTraining().data?.job;
  const outcome = scheduleOutcome(schedule, job);
  useEffect(() => {
    if (!outcome || !schedule || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    if (told(outcome.key)) return;
    const n = new Notification(t("trainNotify.title"), { body: t(outcome.text, { name: schedule.ai_name, run: schedule.run ?? "" }), tag: outcome.key });
    n.onclick = () => window.focus();
  }, [outcome?.key]); // eslint-disable-line react-hooks/exhaustive-deps -- once per outcome
  return null;
}
