import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type DoctorReport, type SetupTask, trainingDoctor, useRunSetup, useStopSetup, useTrainingSetup } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatGB } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

const CUDA_TAGS = ["cu126", "cu128"];

/** Step-by-step help for a step done outside the app (numbered, with a picture where one helps). */
function HowTo({ steps, image, imageAlt }: { steps: string[]; image?: string; imageAlt?: string }) {
  const { t } = useTranslation();
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-acc">{t("trainSetup.howTo")}</summary>
      <ol className="mt-1 grid list-decimal gap-1 ps-5">
        {steps.map((step) => (
          <li key={step} className="wrap-anywhere">
            {step}
          </li>
        ))}
      </ol>
      {image && <img src={image} alt={imageAlt} className="mt-1.5 max-w-full rounded-md border border-line" />}
    </details>
  );
}

function Mark({ ok }: { ok: boolean | null }) {
  const { t } = useTranslation();
  if (ok === null) return <Pill>{t("trainSetup.unknown")}</Pill>;
  return <Pill tone={ok ? "ok" : "warn"}>{ok ? t("trainSetup.done") : t("trainSetup.todo")}</Pill>;
}

/** First-time setup for training, step by step. Each step shows what this PC has now and runs
 * a prepared command with a button; downloads are confirmed first. No free-form commands. */
export function GetReady() {
  const { t, i18n } = useTranslation();
  const setup = useTrainingSetup();
  const run = useRunSetup();
  const stop = useStopSetup();
  const setPage = useUi((s) => s.setPage);
  const [report, setReport] = useState<DoctorReport | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [picked, setCuda] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<SetupTask["task"] | null>(null);
  const s = setup.data;
  // the build that suits this card is preselected (compute capability 12.x needs cu128)
  const cuda = picked ?? s?.cuda_suggested ?? CUDA_TAGS[0];
  const task = s?.task ?? null;
  const running = task?.status === "running";
  const { refetch } = setup;

  useEffect(() => {
    if (task && !running) void refetch();
  }, [task, running, refetch]);

  const check = () => {
    setChecking(true);
    setCheckError(null);
    trainingDoctor()
      .then(setReport, (e) => setCheckError(errorMessage(t, e)))
      .finally(() => setChecking(false));
  };
  const gpu = report?.nvidia_smi;
  const gpuOk = report ? !!gpu && !!gpu.capability && gpu.capability[0] >= 7 : null;
  const start = (which: SetupTask["task"]) => (setConfirm(null), run.mutate({ task: which, cuda }));

  const steps: { key: string; ok: boolean | null; body: React.ReactNode }[] = [
    {
      key: "check",
      ok: gpuOk,
      body: (
        <>
          <Button size="sm" disabled={checking} onClick={check}>
            {checking ? t("myai.job.checking") : t("myai.job.check")}
          </Button>
          {gpu && (
            <span className="wrap-anywhere">
              {t("trainSetup.gpu", { name: gpu.name, vram: formatGB(gpu.vram_total_bytes, i18n.language, 0), cc: gpu.capability?.join(".") ?? "?" })}
            </span>
          )}
          {report && !gpu && <span className="text-rec">{t("trainSetup.noGpu")}</span>}
          {gpuOk && gpu && gpu.vram_total_bytes < 6 * 2 ** 30 && <span className="text-mute wrap-anywhere">{t("trainSetup.smallGpu")}</span>}
          {checkError && <span className="text-rec wrap-anywhere">{checkError}</span>}
        </>
      ),
    },
    {
      key: "vs",
      ok: s?.visual_cpp ?? null,
      body: (
        <>
          {!s?.visual_cpp && <span className="text-mute wrap-anywhere">{t("trainSetup.vsHow")}</span>}
          <HowTo
            steps={[1, 2, 3, 4, 5].map((n) => t(`trainSetup.vsSteps.${n}`))}
            image="/help/vs-desktop-cpp.png"
            imageAlt={t("trainSetup.vsImage")}
          />
        </>
      ),
    },
    {
      key: "python",
      ok: s ? s.python_found || !!s.base_python : null,
      body: s?.base_python ? (
        <code className="wrap-anywhere">{s.base_python}</code>
      ) : (
        <>
          <span className="text-mute wrap-anywhere">{t("trainSetup.pythonHow")}</span>
          <Button size="sm" onClick={() => void refetch()}>
            {t("trainSetup.recheck")}
          </Button>
          <HowTo steps={[1, 2, 3, 4].map((n) => t(`trainSetup.pythonSteps.${n}`))} />
        </>
      ),
    },
    {
      key: "env",
      ok: s ? s.python_found : null,
      body: (
        <>
          <label className="flex items-center gap-1.5">
            CUDA
            <Select value={cuda} onChange={(e) => setCuda(e.target.value)}>
              {CUDA_TAGS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </label>
          <Button
            size="sm"
            variant={s?.python_found ? "default" : "primary"}
            disabled={running || !s?.base_python}
            onClick={() => setConfirm("train_env")}
          >
            {s?.python_found ? t("trainSetup.reinstall") : t("trainSetup.install")}
          </Button>
          <span className="text-mute wrap-anywhere">{t("trainSetup.envHint")}</span>
        </>
      ),
    },
    {
      key: "gguf",
      ok: s ? s.llama_cpp : null,
      body: (
        <>
          <Button size="sm" disabled={running || !s?.git} onClick={() => setConfirm("llama_cpp")}>
            {t("trainSetup.setUp")}
          </Button>
          {s && !s.git && <span className="text-warn wrap-anywhere">{t("trainSetup.needGit")}</span>}
          <span className="text-mute wrap-anywhere">{t("trainSetup.ggufHint")}</span>
          {s && !s.git && <HowTo steps={[1, 2, 3].map((n) => t(`trainSetup.gitSteps.${n}`))} />}
        </>
      ),
    },
    {
      key: "next",
      ok: s ? s.python_found && s.llama_cpp : null,
      body: (
        <Button size="sm" variant="primary" onClick={() => setPage("myai")}>
          {t("trainSetup.toMyAi")}
        </Button>
      ),
    },
  ];

  return (
    <Card className="grid gap-3">
      <CardTitle>{t("trainSetup.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("trainSetup.intro")}</p>
      {/* how far this PC is: steps known to be done, of all */}
      {(() => {
        const done = steps.filter((x) => x.ok === true).length;
        return (
          <div className="grid gap-1" role="status">
            <span className={done === steps.length ? "font-semibold text-ok" : "font-semibold"}>
              {done === steps.length ? t("trainSetup.allDone") : t("trainSetup.progress", { done, total: steps.length })}
            </span>
            <span aria-hidden className="h-2 overflow-hidden rounded-full bg-panel-2">
              <span className="block h-full rounded-full bg-ok transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
            </span>
          </div>
        );
      })()}
      <ol className="grid gap-2">
        {steps.map((step, i) => (
          <li key={step.key} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 rounded-lg border border-line bg-panel-2 p-3">
            <span
              aria-hidden
              className={
                step.ok
                  ? "row-span-2 grid size-7 place-items-center rounded-full bg-ok text-xs font-semibold text-white"
                  : "row-span-2 grid size-7 place-items-center rounded-full border border-line bg-panel text-xs font-semibold"
              }
            >
              {step.ok ? "✓" : i + 1}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">
                {i + 1}. {t(`trainSetup.steps.${step.key}`)}
              </span>
              <Mark ok={step.ok} />
            </div>
            <div className="flex flex-wrap items-center gap-2">{step.body}</div>
          </li>
        ))}
      </ol>

      {confirm && (
        <div role="alertdialog" aria-label={t("trainSetup.confirmTitle")} className="grid gap-2 rounded-md border border-warn p-2.5">
          <span className="wrap-anywhere">
            {t(
              confirm === "train_env" ? "trainSetup.confirmEnv" : "trainSetup.confirmGguf",
              { to: s?.tools_folder ?? "" },
            )}
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="primary" onClick={() => start(confirm)}>
              {t("trainSetup.confirmYes")}
            </Button>
            <Button size="sm" onClick={() => setConfirm(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        </div>
      )}
      {run.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, run.error)}</p>}
      {task && <Terminal task={task} onStop={() => stop.mutate()} />}
    </Card>
  );
}

/** The running (or last) setup task's output, like a terminal. Read-only. */
function Terminal({ task, onStop }: { task: SetupTask; onStop: () => void }) {
  const { t } = useTranslation();
  const box = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [task.output.length]);
  return (
    <div className="grid gap-1.5" role="status">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t(`trainSetup.tasks.${task.task}`)}</span>
        <Pill tone={task.status === "finished" ? "ok" : task.status === "running" ? "warn" : "default"}>{t(`myai.jobStatus.${task.status}`)}</Pill>
        {task.status === "running" && (
          <Button size="sm" variant="danger" onClick={onStop}>
            {t("myai.job.stop")}
          </Button>
        )}
      </div>
      <pre
        ref={box}
        aria-label={t("trainSetup.output")}
        className={cn("max-h-72 overflow-auto rounded bg-code p-2 text-[11px] whitespace-pre-wrap text-code-ink", "wrap-anywhere")}
      >
        {task.output.join("\n")}
      </pre>
      {task.status === "failed" && <span className="text-rec wrap-anywhere">{t("trainSetup.failed")}</span>}
    </div>
  );
}
