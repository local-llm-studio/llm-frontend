// Phase 17 item 135: a short guided check of a new PC: check this PC, then a 10-step test run of
// the smallest model through export and registration, each step marked. A real GPU job: it starts
// only from its own button, and the run is labelled as a test so it can be deleted afterwards.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage, errorText } from "@/api/client";
import { type DoctorReport, type MyAI, type TrainJob, trainingDoctor, useSaveRunNote, useStartTraining, useTraining } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";

export const TEST_BASE = "unsloth/Qwen2.5-0.5B-Instruct"; // the one measured on 4 GB (TRAINING_EXPERIMENT.md)
const TEST_STEPS = 10;
const STEPS = ["check", "train", "export", "register"] as const;
type Step = (typeof STEPS)[number];
type Mark = "todo" | "running" | "ok" | "failed";

/** Each step's mark from the doctor's report and the test run's job. */
export function marks(doctor: DoctorReport | null, checking: boolean, job: TrainJob | null): Record<Step, Mark> {
  const out: Record<Step, Mark> = { check: "todo", train: "todo", export: "todo", register: "todo" };
  out.check = checking ? "running" : doctor ? (doctor.ready ? "ok" : "failed") : "todo";
  if (!job) return out;
  const order = ["doctor", "prepare", "train", "export", "register"];
  const at = order.indexOf(job.stage);
  const done = job.status === "finished";
  const failed = job.status === "failed" || job.status === "stopped";
  for (const step of ["train", "export", "register"] as const) {
    const i = order.indexOf(step);
    if (done) out[step] = step === "register" && !job.registered ? "failed" : "ok";
    else if (at > i) out[step] = "ok";
    else if (at === i || (step === "train" && at < i)) out[step] = failed ? "failed" : "running";
  }
  return out;
}

export function NewPcCheck({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const [doctor, setDoctor] = useState<DoctorReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<string | null>(null);
  const start = useStartTraining(ai.id);
  const note = useSaveRunNote(ai.id);
  const current = useTraining().data?.job ?? null;
  const job = run && current?.run === run && current.ai_id === ai.id ? current : null;
  const m = marks(doctor, checking, job);
  const busy = checking || start.isPending || (!!current && ["running", "stopping"].includes(current.status));

  const go = async () => {
    setError(null);
    setRun(null);
    setChecking(true);
    let report: DoctorReport;
    try {
      report = await trainingDoctor();
    } catch (e) {
      setError(errorMessage(t, e));
      return;
    } finally {
      setChecking(false);
    }
    setDoctor(report);
    if (!report.ready) return;
    start.mutate(
      {
        base_model: TEST_BASE,
        max_steps: TEST_STEPS,
        epochs: 1,
        max_seq_length: 512,
        lora_r: 16,
        unload_models: true,
        confirm_risks: true, // a test of the PC, not of the data: the data's risks do not matter here
      },
      {
        onSuccess: (j) => {
          setRun(j.run);
          note.mutate({ run: j.run, note: t("newPc.runNote") });
        },
        onError: (e) => setError(errorMessage(t, e)),
      },
    );
  };

  const tone = (mark: Mark) => (mark === "ok" ? "ok" : mark === "failed" ? "warn" : "default");
  return (
    <details className="rounded-md border border-line p-2">
      <summary className="cursor-pointer font-semibold">{t("newPc.title")}</summary>
      <div className="mt-1.5 grid gap-1.5">
        <span className="text-mute wrap-anywhere">{t("newPc.intro", { steps: TEST_STEPS, model: TEST_BASE })}</span>
        <ol className="flex flex-wrap gap-1.5" aria-label={t("newPc.title")}>
          {STEPS.map((s) => (
            <li key={s}>
              <Pill tone={tone(m[s])}>
                {t(`newPc.steps.${s}`)} · {t(`newPc.marks.${m[s]}`)}
              </Pill>
            </li>
          ))}
        </ol>
        {doctor && !doctor.ready && (
          <span className="text-rec wrap-anywhere">
            {t("newPc.notReady")} {doctor.issues.filter((i) => i.level === "fail").map((i) => t(`myai.issues.${i.code}`, { defaultValue: i.code, library: i.library ?? "" })).join(", ")}
          </span>
        )}
        {job?.error && <span className="text-rec wrap-anywhere">{errorText(t, job.error.code, job.error.params)}</span>}
        {job?.status === "finished" && job.registered && <span className="text-ok wrap-anywhere">{t("newPc.allGood", { run: job.run })}</span>}
        {error && <span className="text-rec wrap-anywhere">{error}</span>}
        <div>
          <Button size="sm" variant="primary" disabled={busy} onClick={() => void go()}>
            {t("newPc.start")}
          </Button>
        </div>
      </div>
    </details>
  );
}
