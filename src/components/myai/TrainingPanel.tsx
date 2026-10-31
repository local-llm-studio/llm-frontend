import { ChevronDown, FileText, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useModels } from "@/api/chats";
import { api, errorMessage, errorText } from "@/api/client";
import { useStartRun } from "@/api/evals";
import {
  quickTestPoor,
  type RunTip,
  type LossPoint,
  type QuickTest,
  type MyAI,
  type TrainBody,
  type TrainJob,
  type TrainRun,
  trainingDoctor,
  deleteRunPreview,
  useDataset,
  useDeleteRun,
  useBaseModels,
  useCheckpoints,
  useSamples,
  useExportAgain,
  useGradeQuickTest,
  useQuickTest,
  useExports,
  useImportReview,
  useRegisterExport,
  useRemoveDatasetFile,
  useSetWeight,
  useUnlockSplit,
  useRunNewData,
  useRuns,
  type SweepSetting,
  useStartCompare,
  useStartSweep,
  useStartTraining,
  useScheduleTraining,
  useTrainSchedule,
  useCancelSchedule,
  useStopTraining,
  useTraining,
  useTrainCheck,
} from "@/api/myai";
import { CopyButton } from "@/components/chat/CopyButton";
import { BaseModelPicker, trainBaseOf } from "@/components/myai/BaseModelPicker";
import { DatasetViewerButton } from "@/components/myai/DatasetViewer";
import { LiveCharts } from "@/components/board/LiveCharts";
import { JobLog } from "@/components/myai/JobLog";
import { LossChart } from "@/components/myai/LossChart";
import { askToNotify } from "@/components/myai/TrainingNotifier";
import { SmallerCopy } from "@/components/myai/SmallerCopy";
import { formatDuration, overfitting, timeLeft } from "@/lib/trainingLive";
import { SplitBar } from "@/components/myai/SplitBar";
import { TrainingRisks } from "@/components/myai/TrainingRisks";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatDateTime, formatGB, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import {
  CompareRuns,
  ForgettingCheck,
  GeneralMixPicker,
  AutoStopLimits,
  LaoNormalizeSwitch,
  MethodPicker,
  QuantPicker,
  RunDetails,
  SuggestedSettings,
} from "@/components/myai/TrainingExtras";
import { Pager, usePage } from "@/components/ui/Pager";

const STAGES = ["doctor", "prepare", "train", "export", "register"] as const;
// each numbered part (1. data, 2. train, 3. runs) a card of its own on the page, like the AI's card
const section = "grid gap-2 rounded-lg border border-line bg-panel p-3.5";
const sectionTitle = "border-b border-line pb-1.5 text-[14px] font-semibold";

/** Train an AI in the app: its data, a training job with live progress, its runs and versions.
 * The work is done by the scripts in llm-backend/training, run by the backend. */
type TrainTab = "data" | "train" | "runs";
const TRAIN_TABS: TrainTab[] = ["data", "train", "runs"];

export function TrainingPanel({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  // a run's "DPO from this run" fills the form (a new key starts it with those values)
  const [preset, setPreset] = useState<{ n: number; body: Partial<TrainBody> } | null>(null);
  const form = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<TrainTab>("train");
  // Every tab stays mounted (a running job's progress and the form keep their state); the others
  // are only hidden.
  const panel = (id: TrainTab) => ({
    id: `train-tab-${id}`,
    role: "tabpanel",
    "aria-labelledby": `train-tab-btn-${id}`,
    className: cn("grid gap-6", tab !== id && "hidden"),
  });
  return (
    <div className="grid gap-4" role="region" aria-label={t("myai.trainTitle")}>
      <TrainKpis ai={ai} onTab={setTab} />
      <div role="tablist" aria-label={t("trainTabs.label")} className="flex gap-1 border-b border-line">
        {TRAIN_TABS.map((id) => (
          <button
            key={id}
            id={`train-tab-btn-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={`train-tab-${id}`}
            className={cn("-mb-px border-b-2 px-3.5 py-2 text-[13.5px]", tab === id ? "border-acc font-semibold text-ink" : "border-transparent text-mute hover:text-ink")}
            onClick={() => setTab(id)}
          >
            {t(`trainTabs.${id}`)}
          </button>
        ))}
      </div>
      <div {...panel("data")}>
        <DataSection ai={ai} />
      </div>
      <div {...panel("train")}>
        <TrainSteps />
        {/* keyed: a new base model in the AI's settings resets the form */}
        <div ref={form} className="grid">
          <TrainSection key={`${trainBaseOf(ai)}-${preset?.n ?? 0}`} ai={ai} preset={preset?.body} />
        </div>
        <ManualSteps ai={ai} />
      </div>
      <div {...panel("runs")}>
        <RunsSection
          ai={ai}
          onPreset={(body) => {
            setPreset({ n: (preset?.n ?? 0) + 1, body });
            setTab("train"); // the filled form is on the Train tab
            requestAnimationFrame(() => form.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }));
          }}
        />
      </div>
    </div>
  );
}

function DataSection({ ai }: { ai: MyAI }) {
  const { t, i18n } = useTranslation();
  const data = useDataset(ai.id);
  const review = useImportReview(ai.id);
  const remove = useRemoveDatasetFile(ai.id);
  const unlock = useUnlockSplit(ai.id);
  const weight = useSetWeight(ai.id);
  const error = data.error ?? review.error ?? remove.error;
  const files = usePage(data.data?.files);
  return (
    <section className={section} aria-label={t("myai.data.title")}>
      {/* the amount on top, with what adds or shows data on the right */}
      <div className="flex flex-wrap items-start gap-3 border-b border-line pb-3">
        <div className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-[14px] font-semibold">{t("myai.data.title")}</span>
          <span className="text-mute wrap-anywhere">{t("myai.data.hint")}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" disabled={review.isPending} onClick={() => review.mutate(["corrections", "thumbs_up"])}>
            {t("myai.data.fromReview")}
          </Button>
          {(data.data?.records ?? 0) + Object.values(data.data?.card?.counts ?? {}).reduce((a, b) => a + b, 0) > 0 && (
            <DatasetViewerButton ai={ai} />
          )}
        </div>
      </div>
      {data.data && (
        <>
          <span className="text-[15px] font-semibold">{t("myai.data.total", { count: data.data.records })}</span>
          {/* one row per source file: its size, how many times it is trained on, remove */}
          <ul className="grid gap-1.5">
            {files.items.map((f) => (
              <li key={f.name} className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel-2 px-3 py-2">
                <FileText aria-hidden className="size-4 shrink-0 text-mute" />
                <code className="min-w-0 flex-1 font-mono text-[12.5px] wrap-anywhere">{f.name}</code>
                <span className="text-xs text-mute tabular-nums">
                  {t("myai.data.records", { count: f.records })} · {formatNumber(f.bytes / 1024, i18n.language, 0)} KB
                </span>
                <Select
                  className="py-0.5 text-xs"
                  aria-label={t("weights.label", { name: f.name })}
                  title={t("weights.hint")}
                  value={f.weight ?? 1}
                  onChange={(e) => weight.mutate({ file: f.name, times: Number(e.target.value) })}
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n} value={n}>
                      {t("weights.times", { n })}
                    </option>
                  ))}
                </Select>
                <Button size="sm" variant="ghost" className="px-1.5 text-mute hover:text-rec" aria-label={t("myai.data.remove", { name: f.name })} onClick={() => remove.mutate(f.name)}>
                  <X aria-hidden className="size-4" />
                </Button>
              </li>
            ))}
          </ul>
          <Pager {...files.pager} />
          {/* how the last training split it, and whether the check questions are locked */}
          {(data.data.card?.counts || data.data.locked) && (
            <div className="grid gap-2 rounded-lg border border-line px-3 py-2.5">
              {data.data.card?.counts && <SplitBar counts={data.data.card.counts} />}
              {data.data.locked && (
                <span className="flex flex-wrap items-center gap-2">
                  <Pill tone="ok">🔒</Pill>
                  <span className="min-w-0 flex-1 wrap-anywhere">{t("lockSplit.locked", { val: data.data.locked.val, test: data.data.locked.test })}</span>
                  <Button size="sm" disabled={unlock.isPending} onClick={() => unlock.mutate(undefined)}>
                    {t("lockSplit.unlock")}
                  </Button>
                </span>
              )}
            </div>
          )}
        </>
      )}
      <p className="text-xs text-mute wrap-anywhere">{t("myai.data.compareHint")}</p>
      {error && <p className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
    </section>
  );
}

function TrainSection({ ai, preset }: { ai: MyAI; preset?: Partial<TrainBody> }) {
  const { t, i18n } = useTranslation();
  const status = useTraining().data;
  const start = useStartTraining(ai.id);
  const runs = useRuns(ai.id, status?.job?.status);
  const stop = useStopTraining();
  const compare = useStartCompare(ai.id);
  const [compareWith, setCompareWith] = useState("");
  const sweep = useStartSweep(ai.id);
  const [sweepSetting, setSweepSetting] = useState<SweepSetting | "">("");
  const [sweepValues, setSweepValues] = useState("");
  // the other values to try: numbers typed with commas, at most three
  const values = sweepValues
    .split(/[,\s]+/)
    .map(Number)
    .filter((v) => Number.isFinite(v) && v > 0)
    .slice(0, 3);
  const sweeping = !!sweepSetting && values.length > 0 && !compareWith;
  const openData = useUi((s) => s.openData);
  const [doctor, setDoctor] = useState<Awaited<ReturnType<typeof trainingDoctor>> | null>(null);
  const [doctorError, setDoctorError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [form, setForm] = useState<TrainBody>({
    base_model: trainBaseOf(ai),
    max_steps: 60,
    epochs: 1,
    max_seq_length: 512,
    lora_r: 16,
    unload_models: true,
    quant: "q4_k_m",
    ...preset,
  });
  const formRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (preset) formRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" });
  }, [preset]);
  const job = status?.job ?? null;
  const ours = job && job.ai_id === ai.id ? job : null;
  // risks of the run in the form; "start anyway" needs them read and accepted
  const plan = useTrainCheck(ai.id, form);
  const risks = plan.data?.risks ?? [];
  const [accepted, setAccepted] = useState(false);
  // an acceptance covers the risks that were shown: new or different risks need it again
  const riskKey = risks.map((r) => `${r.code}:${r.level}`).join(",");
  const [acceptedFor, setAcceptedFor] = useState(riskKey);
  if (acceptedFor !== riskKey) {
    setAcceptedFor(riskKey);
    setAccepted(false);
  }
  const memorizedLoss = status?.memorized_loss ?? 0.05;
  const busy = !!job && ["running", "stopping"].includes(job.status);
  const num = (key: keyof TrainBody) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: Number(e.target.value) });

  const check = () => {
    setChecking(true);
    setDoctorError(null);
    trainingDoctor()
      .then(setDoctor, (e) => setDoctorError(errorMessage(t, e)))
      .finally(() => setChecking(false));
  };

  return (
    <section ref={formRef} className={section} aria-label={t("myai.job.title")}>
      <span className={sectionTitle}>{t("myai.job.title")}</span>
      {status && !status.python_found && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-warn wrap-anywhere">{t("myai.job.noEnv", { path: status.python })}</span>
          <Button size="sm" variant="primary" onClick={() => useUi.getState().setPage("overview")}>
            {t("trainSetup.open")}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={checking || !status?.python_found} onClick={check}>
          {checking ? t("myai.job.checking") : t("myai.job.check")}
        </Button>
        {doctor && (
          <span className={doctor.ready ? "text-ok" : "text-rec"}>
            {doctor.ready ? t("myai.job.ready", { gpu: doctor.torch_gpu?.name ?? "" }) : t("myai.job.notReady")}
          </span>
        )}
        {doctor?.issues.map((i) => (
          <Pill key={i.code + (i.library ?? "")} tone={i.level === "fail" ? "default" : "warn"}>
            {t(`myai.issues.${i.code}`, { defaultValue: i.code, library: i.library ?? "" })}
          </Pill>
        ))}
        {doctorError && <span className="text-rec wrap-anywhere">{doctorError}</span>}
      </div>
      <ScheduledRun />

      {!busy && (
        <div className="grid gap-4">
          <FormGroup n={1} title={t("trainForm.model")}>
          <BaseModelPicker value={form.base_model} onChange={(base_model) => setForm({ ...form, base_model, from_run: null })} />
          <span className="text-mute wrap-anywhere">{t("trainBase.fromAi")}</span>
          <StartFrom
            aiId={ai.id}
            runs={(runs.data ?? []).filter((r) => r.status === "finished" && r.adapter && r.base_model === form.base_model)}
            value={form.from_run ?? null}
            step={form.from_step ?? null}
            onChange={(from_run) => setForm({ ...form, from_run, from_step: null })}
          />
          <MethodPicker ai={ai} form={form} onChange={setForm} />
          </FormGroup>

          <FormGroup n={2} title={t("trainForm.settings")}>
          <SuggestedSettings check={plan.data} form={form} onChange={setForm} />
          <div className="grid grid-cols-2 gap-3 min-[700px]:grid-cols-4">
            <label className="grid gap-1">
              {t("myai.job.steps")}
              <Input type="number" min={-1} value={form.max_steps} onChange={num("max_steps")} />
            </label>
            <label className="grid gap-1">
              {t("myai.job.epochs")}
              <Input type="number" min={0.1} step={0.5} value={form.epochs} onChange={num("epochs")} />
            </label>
            <label className="grid gap-1">
              {t("myai.job.seqLength")}
              <Input type="number" min={128} step={128} value={form.max_seq_length} onChange={num("max_seq_length")} />
            </label>
            <label className="grid gap-1">
              {t("myai.job.loraR")}
              <Input type="number" min={4} max={128} value={form.lora_r} onChange={num("lora_r")} />
            </label>
          </div>
          <span className="text-mute wrap-anywhere">{t("myai.job.stepsHint")}</span>
          <SettingsHelp />
          <QuantPicker form={form} onChange={setForm} />
          {/* used less often: folded */}
          <details className="group rounded-lg border border-line px-3 py-2">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
              {t("trainForm.more")}
              <ChevronDown aria-hidden className="size-4 text-mute transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 grid gap-3">
          <GeneralMixPicker ai={ai} form={form} onChange={setForm} />
          {(form.method ?? "sft") === "sft" && (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={form.early_stop ?? true} onChange={(e) => setForm({ ...form, early_stop: e.target.checked })} />
              <span className="grid gap-0.5">
                <span>{t("earlyStop.label")}</span>
                <span className="text-mute wrap-anywhere">{t("earlyStop.hint")}</span>
              </span>
            </label>
          )}
          {(form.method ?? "sft") === "sft" && (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={form.lock_split ?? false} onChange={(e) => setForm({ ...form, lock_split: e.target.checked })} />
              <span className="grid gap-0.5">
                <span>{t("lockSplit.label")}</span>
                <span className="text-mute wrap-anywhere">{t("lockSplit.hint")}</span>
              </span>
            </label>
          )}
          {(form.method ?? "sft") === "sft" && (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={form.samples ?? false} onChange={(e) => setForm({ ...form, samples: e.target.checked })} />
              <span className="grid gap-0.5">
                <span>{t("samples.label")}</span>
                <span className="text-mute wrap-anywhere">{t("samples.hint")}</span>
              </span>
            </label>
          )}
          <LaoNormalizeSwitch />
          <AutoStopLimits />
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={form.unload_models} onChange={(e) => setForm({ ...form, unload_models: e.target.checked })} />
            {t("myai.job.unload")}
          </label>
          <CompareWith base={form.base_model} value={compareWith} onChange={setCompareWith} disabled={!!form.from_run || (form.method ?? "sft") !== "sft"} />
          {!compareWith && !form.from_run && (form.method ?? "sft") === "sft" && (
            <div className="grid gap-1">
              <span>{t("sweep.label")}</span>
              <div className="flex flex-wrap items-center gap-2">
                <Select aria-label={t("sweep.setting")} value={sweepSetting} onChange={(e) => setSweepSetting(e.target.value as SweepSetting | "")}>
                  <option value="">{t("sweep.none")}</option>
                  {(["epochs", "learning_rate", "lora_r"] as const).map((k) => (
                    <option key={k} value={k}>
                      {t(`sweep.settings.${k}`)}
                    </option>
                  ))}
                </Select>
                {sweepSetting && (
                  <Input
                    className="w-48"
                    aria-label={t("sweep.values")}
                    placeholder={t(`sweep.example.${sweepSetting}`)}
                    value={sweepValues}
                    onChange={(e) => setSweepValues(e.target.value)}
                  />
                )}
              </div>
              {sweeping && <span className="text-mute wrap-anywhere">{t("sweep.hint", { count: values.length + 1 })}</span>}
            </div>
          )}
            </div>
          </details>
          </FormGroup>

          <FormGroup n={3} title={t("trainForm.start")}>
          <p className="text-mute wrap-anywhere">{t("myai.job.licenseReminder")}</p>
          {plan.data && (
            <TrainingRisks
              check={plan.data}
              onFix={(change) => (change === "addData" ? openData(ai.id) : setForm({ ...form, ...change }))}
            />
          )}
          {risks.length > 0 && (
            <label className="flex items-start gap-1.5">
              <input type="checkbox" className="mt-0.5" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} />
              <span className="wrap-anywhere">{t("myai.risks.accept")}</span>
            </label>
          )}
          <Button
            variant="primary"
            className="justify-self-start"
            disabled={start.isPending || compare.isPending || sweep.isPending || !status?.python_found || !form.base_model || (risks.length > 0 && !accepted)}
            onClick={() => {
              const body = { ...form, confirm_risks: risks.length > 0 && accepted };
              if (compareWith && !form.from_run && (form.method ?? "sft") === "sft") compare.mutate({ train: body, others: [compareWith] });
              else if (sweeping && sweepSetting) sweep.mutate({ train: body, setting: sweepSetting, values });
              else start.mutate(body);
            }}
          >
            {compareWith
              ? t("compareBases.start")
              : sweeping
                ? t("sweep.start", { count: values.length + 1 })
                : risks.length > 0
                  ? t("myai.risks.startAnyway")
                  : t("myai.job.start")}
          </Button>
          {(start.error ?? compare.error ?? sweep.error) && (
            <p className="text-rec wrap-anywhere">{errorMessage(t, start.error ?? compare.error ?? sweep.error)}</p>
          )}
          {!compareWith && !sweeping && (
            <ScheduleTraining
              ai={ai}
              body={{ ...form, confirm_risks: risks.length > 0 && accepted }}
              disabled={!status?.python_found || !form.base_model || (risks.length > 0 && !accepted)}
            />
          )}
          </FormGroup>
        </div>
      )}

      {busy && !ours && <p className="text-mute wrap-anywhere">{t("myai.job.otherRunning", { name: job?.ai_name })}</p>}
      {ours && (
        <div className="grid gap-1.5" role="status">
          <ol className="flex flex-wrap gap-1.5">
            {STAGES.map((s) => (
              <li key={s}>
                <Pill tone={s === ours.stage ? (ours.status === "failed" ? "default" : "warn") : STAGES.indexOf(s) < STAGES.indexOf(ours.stage) || ours.status === "finished" ? "ok" : "default"}>
                  {t(`myai.stages.${s}`)}
                </Pill>
              </li>
            ))}
          </ol>
          {/* Stop sits on the status line: in view at once, not below the chart and its table */}
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {t(`myai.jobStatus.${ours.status}`)} · {ours.run}
            </span>
            {busy && (
              <>
                {ours.stage === "train" && ours.status === "running" && (
                  <Button size="sm" disabled={!!ours.stop_at_checkpoint} title={t("stopAt.hint")} onClick={() => stop.mutate(true)}>
                    {ours.stop_at_checkpoint ? t("stopAt.waiting") : t("stopAt.button")}
                  </Button>
                )}
                <Button size="sm" variant="danger" disabled={ours.status === "stopping"} onClick={() => stop.mutate(false)}>
                  {ours.status === "stopping" ? (ours.step ? t("myai.job.stopping") : t("myai.job.stoppingNow")) : t("myai.job.stop")}
                </Button>
              </>
            )}
          </div>
          {ours.stage === "train" && ours.max_steps ? (
            <>
              <progress className="w-full" max={ours.max_steps} value={ours.step ?? 0} aria-label={t("myai.job.progress")} />
              <span className="text-mute">
                {t("myai.job.stepOf", { step: ours.step ?? 0, total: ours.max_steps })}
                {` (${formatNumber(((ours.step ?? 0) / ours.max_steps) * 100, i18n.language, 0)}%)`}
                {ours.loss != null && ` · loss ${formatNumber(ours.loss, i18n.language, 3)}`}
                {ours.eval_loss != null && ` · eval ${formatNumber(ours.eval_loss, i18n.language, 3)}`}
                {ours.vram_peak_bytes != null && ` · VRAM ${formatGB(ours.vram_peak_bytes, i18n.language, 2)} GB`}
              </span>
              <LiveTimes job={ours} />
              {ours.loss != null && ours.loss < memorizedLoss && (
                <p className="text-warn wrap-anywhere">{t("myai.risks.memorizingLive", { loss: formatNumber(ours.loss, i18n.language, 4) })}</p>
              )}
              <OverfitWarning history={ours.history ?? []} />
            </>
          ) : null}
          {/* kept after training ends, so the curve can be read once the job has finished */}
          {(ours.stage === "train" || (ours.history?.length ?? 0) > 0) && (
            <>
              <LossChart history={ours.history ?? []} maxSteps={ours.max_steps} checkpoints={ours.checkpoints} bestStep={ours.best_step} />
              <LiveCharts history={ours.history ?? []} name={ours.run} />
            </>
          )}
          {ours.error && <p className="text-rec wrap-anywhere">{errorText(t, ours.error.code, ours.error.params)}</p>}
          {ours.early_stopped && <p className="text-ok wrap-anywhere">{t("earlyStop.stoppedHint")}</p>}
          {(ours.queued?.length ?? 0) > 0 && (
            <p className="text-mute wrap-anywhere">{t("compareBases.queued", { models: ours.queued!.join(", ") })}</p>
          )}
          {ours.auto_stop && (
            <p role="alert" className="text-warn wrap-anywhere">
              {t(`autoStop.why.${ours.auto_stop.reason}`, { value: ours.auto_stop.value ?? "", step: ours.auto_stop.step ?? "" })}
            </p>
          )}
          {ours.status === "finished" &&
            (ours.warning === "MYAI_DUPLICATE_RUN" ? (
              // the same model file as an earlier run: nothing to register (same base, data, settings and seed)
              <p className="text-warn wrap-anywhere">
                {errorText(t, ours.warning, { run: ours.run, ...ours.warning_params })} {t("myai.job.duplicateHint")}
              </p>
            ) : (
              <p className={ours.registered ? "text-ok" : "text-warn"}>
                {ours.registered ? t("myai.job.registered") : t("myai.job.notRegistered", { code: ours.warning ?? "" })}
              </p>
            ))}
          {ours.log.length > 0 && <JobLog lines={ours.log} open={ours.status === "failed" || !!ours.auto_stop} />}
        </div>
      )}
    </section>
  );
}

function RunsSection({ ai, onPreset }: { ai: MyAI; onPreset: (body: Partial<TrainBody>) => void }) {
  const { t, i18n } = useTranslation();
  const openData = useUi((s) => s.openData);
  const job = useTraining().data?.job;
  const runs = useRuns(ai.id, job?.status);
  const exports = useExports(ai.id);
  const register = useRegisterExport(ai.id);
  const start = useStartTraining(ai.id);
  const exportAgain = useExportAgain(ai.id);
  const quick = useQuickTest(ai.id);
  const grade = useGradeQuickTest(ai.id);
  const startEval = useStartRun();
  const openEval = useUi((s) => s.openEval);
  const openBoard = useUi((s) => s.openBoard);
  const busy = !!job && ["running", "stopping"].includes(job.status);
  // one line per run; a click opens its details and its less used actions
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const toggle = (run: string) =>
    setOpen((o) => {
      const next = new Set(o);
      if (!next.delete(run)) next.add(run);
      return next;
    });
  const page = usePage(runs.data); // newest first, 10 a page
  const { refetch } = exports;
  useEffect(() => {
    if (job?.status === "finished") void refetch();
  }, [job?.status, refetch]);

  const trained = (ai.versions ?? []).filter((v) => v.deploy_provider && v.deploy_model);
  const compareVersions = () => {
    if (!ai.eval_set_id) return;
    const targets = [
      // the base can be compared only when it is an installed chat model (not a Hugging Face repository)
      ...(ai.base_model && (ai.base_provider === "lmstudio" || ai.base_provider === "ollama")
        ? [{ provider: ai.base_provider, model: ai.base_model }]
        : []),
      ...trained.slice(-3).map((v) => ({ provider: v.deploy_provider!, model: v.deploy_model! })),
    ];
    startEval.mutate({ set_id: ai.eval_set_id, targets, judge: null }, { onSuccess: (r) => openEval(ai.eval_set_id!, r.id) });
  };

  return (
    <section className={section} aria-label={t("myai.runs.title")}>
      <span className={sectionTitle}>{t("myai.runs.title")}</span>
      {runs.data?.length === 0 && <p className="text-mute">{t("myai.runs.none")}</p>}
      <ul className="grid gap-1.5">
        {page.items.map((r) => {
          // the newest finished run shows its advice without being opened
          const newestFinished = runs.data?.find((x) => x.status === "finished")?.run === r.run;
          const exp = exports.data?.find((x) => x.run === r.run);
          const expanded = open.has(r.run);
          const trained = r.status === "finished" && r.adapter && r.base_model;
          const training = busy && job?.ai_id === ai.id && job?.run === r.run;
          // no step trained and no job on it: the app closed (or the job ended) before training began
          const cutOff = r.status === "empty" && !training;
          return (
            <li key={r.run} className={cn("grid gap-2 rounded-xl border border-line px-3 py-2", expanded && "shadow-card")}>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="flex items-center gap-1 font-semibold"
                  aria-expanded={expanded}
                  aria-label={t("runsList.details", { run: r.run })}
                  onClick={() => toggle(r.run)}
                >
                  <span aria-hidden className="inline-block w-3 text-mute">
                    {expanded ? "▾" : "▸"}
                  </span>
                  {r.run}
                </button>
                {training ? (
                  <Pill tone="ok">{t("runsList.training")}</Pill>
                ) : cutOff ? (
                  <Pill tone="warn" title={t("runsList.cutOffHint")}>
                    {t("runsList.cutOff")}
                  </Pill>
                ) : (
                  <Pill tone={r.status === "finished" ? "ok" : r.status === "interrupted" ? "warn" : "default"}>{t(`myai.runStatus.${r.status}`)}</Pill>
                )}
                {r.base_model && <span className="max-w-56 truncate text-mute" title={r.base_model}>{r.base_model.split("/").pop()}</span>}
                {r.method === "dpo" && !expanded && <Pill>{t("train15.dpoPill")}</Pill>}
                {r.from_run && <Pill className="whitespace-normal wrap-anywhere">{t("myai.fromRun.pill", { run: r.from_run })}</Pill>}
                {r.compare_group && (
                  <Pill title={t("compareBases.pillHint")}>
                    {t("compareBases.pill")}
                  </Pill>
                )}
                {r.metrics.eval_loss != null && <span className="text-mute">eval loss {formatNumber(r.metrics.eval_loss, i18n.language, 3)}</span>}
                {r.memorized && (
                  <Pill tone="warn" title={t("myai.risks.memorizedHint")}>
                    {t("myai.risks.memorized", { loss: formatNumber(r.metrics.train_loss ?? 0, i18n.language, 4) })}
                  </Pill>
                )}
                {r.evaluated === true && <Pill tone="ok">{t("myai.risks.evaluated")}</Pill>}
                {exp?.registered && <Pill tone="ok">{t("myai.registered")}</Pill>}
                {r.quick_test && (
                  <Pill tone={r.quick_test.good === r.quick_test.total && r.quick_test.lao * 2 >= r.quick_test.total ? "ok" : "warn"} title={t("quickTest.pillHint", { lao: r.quick_test.lao, repeating: r.quick_test.repeating })}>
                    {t("quickTest.pill", { good: r.quick_test.good, total: r.quick_test.total })}
                    {r.quick_test.grade != null && ` · ${t("grade.short", { score: r.quick_test.grade })}`}
                  </Pill>
                )}
                {r.quick_test?.change && <QuickChange change={r.quick_test.change} />}
                {!!r.quick_test?.trained_on && (
                  <Pill tone="warn" title={t("quickChange.trainedOnHint")}>
                    {t("quickChange.trainedOn", { count: r.quick_test.trained_on })}
                  </Pill>
                )}
                {r.note && !expanded && <span className="min-w-0 max-w-64 truncate text-mute italic" title={r.note}>{r.note}</span>}
                <span className="flex-1" />
                {(r.status === "interrupted" || r.status === "stopped") && r.checkpoints > 0 && (
                  <Button
                    size="sm"
                    disabled={busy || start.isPending}
                    onClick={() => start.mutate({ base_model: r.base_model ?? trainBaseOf(ai), max_steps: -1, epochs: 1, max_seq_length: 512, lora_r: 16, unload_models: true, resume_run: r.run })}
                  >
                    {t("myai.runs.resume")}
                  </Button>
                )}
                {cutOff && r.config?.base_model && (
                  <Button size="sm" disabled={busy} title={t("runsList.againHint")} onClick={() => onPreset(sameSettings(r))}>
                    {t("runsList.again")}
                  </Button>
                )}
                {r.status === "finished" && r.adapter && !r.exported && (
                  <Button size="sm" variant="primary" disabled={busy || exportAgain.isPending} title={t("exportAgain.hint")} onClick={() => exportAgain.mutate(r.run)}>
                    {t("exportAgain.button")}
                  </Button>
                )}
                {exp && !exp.registered && !exp.duplicate_of && (
                  <Button size="sm" variant="primary" disabled={register.isPending} onClick={() => register.mutate(r.run)}>
                    {t("myai.register")}
                  </Button>
                )}
                {trained && (
                  <Button
                    size="sm"
                    disabled={busy}
                    title={t("continueTrain.hint", { run: r.run })}
                    onClick={() =>
                      onPreset({
                        base_model: r.base_model!,
                        method: "sft",
                        from_run: r.run,
                        max_steps: -1,
                        epochs: 1,
                        lora_r: Number(r.config?.lora_r ?? 16),
                      })
                    }
                  >
                    {t("continueTrain.button")}
                  </Button>
                )}
              </div>
              {(expanded || newestFinished) && <RunAdvice run={r} onPreset={onPreset} onData={() => openData(ai.id)} />}
              {expanded && (
                <div className="grid gap-3 border-t border-line pt-3">
                  {/* what the run measured, and what can be done with it */}
                  <div className="flex flex-wrap items-center gap-2 rounded-lg bg-panel-2 px-3 py-2">
                    {r.measured?.seconds != null && (
                      <span className="text-mute">
                        {t("myai.measured", {
                          minutes: formatNumber(r.measured.seconds / 60, i18n.language, 1),
                          vram: formatGB(r.measured.vram_peak_bytes ?? 0, i18n.language, 2),
                        })}
                      </span>
                    )}
                    {r.evaluated === false && (
                      <Pill tone="warn" title={t("myai.risks.notEvaluatedHint")}>
                        {t("myai.risks.notEvaluated")}
                      </Pill>
                    )}
                    {r.early_stopped && <Pill title={t("earlyStop.stoppedHint")}>{t("earlyStop.stopped")}</Pill>}
                    {r.auto_stop && (
                      <Pill tone="warn" title={t(`autoStop.why.${r.auto_stop.reason}`, { value: r.auto_stop.value ?? "", step: r.auto_stop.step ?? "" })}>
                        {t("autoStop.pill")}
                      </Pill>
                    )}
                    {exp?.duplicate_of && (
                      <Pill tone="warn" title={t("myai.runs.duplicateHint")}>
                        {t("myai.runs.duplicate", { run: exp.duplicate_of })}
                      </Pill>
                    )}
                    <span className="flex-1" />
                    {trained && r.method !== "dpo" && (
                      <Button
                        size="sm"
                        disabled={busy}
                        title={t("train16.dpoFromHint")}
                        onClick={() =>
                          onPreset({
                            base_model: r.base_model!,
                            method: "dpo",
                            from_run: r.run,
                            beta: 0.1,
                            learning_rate: 5e-6,
                            max_steps: -1,
                            epochs: 1,
                            lora_r: Number(r.config?.lora_r ?? 16),
                          })
                        }
                      >
                        {t("train16.dpoFrom")}
                      </Button>
                    )}
                    {r.exported && (
                      <Button size="sm" disabled={busy || quick.isPending} title={t("quickTest.hint")} onClick={() => quick.mutate(r.run)}>
                        {quick.isPending && quick.variables === r.run ? t("quickTest.running") : t("quickTest.button")}
                      </Button>
                    )}
                    <Button size="sm" onClick={() => openBoard([`${ai.id}/${r.run}`])}>
                      {t("board.open")}
                    </Button>
                    {r.compare_group && (
                      <Button
                        size="sm"
                        onClick={() => openBoard((runs.data ?? []).filter((x) => x.compare_group === r.compare_group).map((x) => `${ai.id}/${x.run}`))}
                      >
                        {t("compareBases.openBoard")}
                      </Button>
                    )}
                    <DeleteRun aiId={ai.id} run={r.run} disabled={busy && job?.ai_id === ai.id && job?.run === r.run} />
                  </div>
                  {/* each part in a card of its own; a part with nothing to show leaves no empty card */}
                  <RunBlock title={r.quick_test || quick.data?.run === r.run || grade.data?.run === r.run ? t("runBlocks.quick") : undefined}>
                    {r.quick_test && (
                      <GradeButton
                        ai={ai}
                        busy={grade.isPending}
                        onGrade={(provider, model) => grade.mutate({ run: r.run, provider, model })}
                      />
                    )}
                    {grade.isError && grade.variables?.run === r.run && <p className="text-rec wrap-anywhere">{errorMessage(t, grade.error)}</p>}
                    {grade.data?.run === r.run ? <QuickTestResult result={grade.data} /> : quick.data?.run === r.run && <QuickTestResult result={quick.data} />}
                    {quick.isError && quick.variables === r.run && <p className="text-rec wrap-anywhere">{errorMessage(t, quick.error)}</p>}
                  </RunBlock>
                  <RunBlock>
                    {r.checkpoints > 0 && (
                      <CheckpointList
                        aiId={ai.id}
                        run={r}
                        busy={busy}
                        onStart={(step) => onPreset({ ...sameSettings(r), method: "sft", from_run: r.run, from_step: step, max_steps: -1, epochs: 1 })}
                      />
                    )}
                    <SampleAnswers aiId={ai.id} run={r.run} />
                  </RunBlock>
                  <RunBlock>
                    <RunDetails aiId={ai.id} run={r} />
                  </RunBlock>
                  <RunBlock>
                    <ForgettingCheck ai={ai} run={r} />
                  </RunBlock>
                  <RunBlock>
                    <SmallerCopy aiId={ai.id} run={r.run} exports={exports.data ?? []} disabled={busy} />
                  </RunBlock>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager {...page.pager} />
      <CompareRuns runs={runs.data ?? []} />
      {(register.error ?? start.error ?? exportAgain.error) && (
        <p className="text-rec wrap-anywhere">{errorMessage(t, register.error ?? start.error ?? exportAgain.error)}</p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => (void runs.refetch(), void exports.refetch())}>
          {t("myai.refreshExports")}
        </Button>
        <Button size="sm" disabled={!ai.eval_set_id || trained.length === 0 || startEval.isPending} onClick={compareVersions}>
          {t("myai.runs.compareVersions")}
        </Button>
        {!ai.eval_set_id && <span className="text-mute wrap-anywhere">{t("myai.runs.needEvalSet")}</span>}
        <ResetQuickQuestions aiId={ai.id} />
      </div>
      {startEval.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, startEval.error)}</p>}
    </section>
  );
}

const SAMPLE_STEPS = 4; // the checkpoints shown side by side (the newest)

/** One part of an opened run (tests, checkpoints, notes, forgetting, smaller copy) in a card;
 * hidden when what it holds draws nothing. */
function RunBlock({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 rounded-lg border border-line p-3 empty:hidden">
      {title && <h5 className="text-[13px] font-semibold">{title}</h5>}
      {children}
    </div>
  );
}

/** One numbered group of the training form, on a raised surface. */
function FormGroup({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-3 rounded-xl border border-line bg-panel-2 p-4">
      <h4 className="flex items-center gap-2 text-[13.5px] font-semibold">
        <span aria-hidden className="grid size-6 place-items-center rounded-full bg-acc text-xs text-acc-ink">
          {n}
        </span>
        {title}
      </h4>
      {children}
    </div>
  );
}

/** The AI at a glance, above the tabs: its data, its newest finished run, that run's quick test
 * (against the run before it) and the run scheduled for later. A tile opens its tab. */
function TrainKpis({ ai, onTab }: { ai: MyAI; onTab: (tab: TrainTab) => void }) {
  const { t, i18n } = useTranslation();
  const status = useTraining().data;
  const data = useDataset(ai.id).data;
  const runs = useRuns(ai.id, status?.job?.status).data;
  const schedule = useTrainSchedule().data?.schedule;
  const last = Array.isArray(runs) ? runs.find((r) => r.status === "finished") : undefined;
  const quick = last?.quick_test;
  const job = status?.job && status.job.ai_id === ai.id && ["running", "stopping"].includes(status.job.status) ? status.job : null;
  const tile = "grid content-start gap-0.5 rounded-xl border border-line bg-panel px-3.5 py-3 text-left shadow-card hover:border-acc";
  const big = "text-[20px] leading-tight font-semibold tabular-nums";
  return (
    <div className="grid grid-cols-2 gap-3 min-[900px]:grid-cols-4" aria-label={t("trainKpis.label")}>
      <button type="button" className={tile} onClick={() => onTab("data")}>
        <span className="text-xs text-mute">{t("trainKpis.data")}</span>
        <span className={big}>{formatNumber(data?.records ?? 0, i18n.language, 0)}</span>
        <span className="text-xs text-mute">{t("trainKpis.files", { count: data?.files.length ?? 0 })}</span>
      </button>
      <button type="button" className={tile} onClick={() => onTab(job ? "train" : "runs")}>
        <span className="text-xs text-mute">{t(job ? "trainKpis.training" : "trainKpis.lastRun")}</span>
        <span className={big}>{job?.run ?? last?.run ?? "—"}</span>
        <span className="text-xs text-mute">
          {job
            ? t("trainKpis.step", { step: job.step ?? 0, max: job.max_steps ?? "?" })
            : last?.metrics.eval_loss != null
              ? `eval loss ${formatNumber(last.metrics.eval_loss, i18n.language, 3)}`
              : ""}
        </span>
      </button>
      <button type="button" className={tile} onClick={() => onTab("runs")}>
        <span className="text-xs text-mute">{t("trainKpis.quick")}</span>
        <span className={cn(big, quick && (quickTestPoor(quick) ? "text-warn" : "text-ok"))}>{quick ? `${quick.good}/${quick.total}` : "—"}</span>
        <span className="text-xs text-mute">
          {quick?.change ? `${quick.change.good >= 0 ? "▲" : "▼"} ${t("trainKpis.vs", { run: quick.change.vs, good: quick.change.good > 0 ? `+${quick.change.good}` : quick.change.good })}` : ""}
        </span>
      </button>
      <button type="button" className={tile} onClick={() => onTab("train")}>
        <span className="text-xs text-mute">{t("trainKpis.scheduled")}</span>
        <span className={cn(big, "text-[16px]")}>
          {schedule?.ai_id === ai.id && schedule.status === "waiting" ? formatDateTime(schedule.at, i18n.language) : "—"}
        </span>
        <span className="text-xs text-mute">{schedule?.ai_id === ai.id ? t(`trainKpis.schedule.${schedule.status}`) : ""}</span>
      </button>
    </div>
  );
}

/** New quick-test questions at the next quick test (runs are then compared on the new ones). */
function ResetQuickQuestions({ aiId }: { aiId: string }) {
  const { t } = useTranslation();
  const [done, setDone] = useState(false);
  return (
    <>
      <Button size="sm" title={t("quickChange.resetHint")} onClick={() => void api(`/api/myai/${aiId}/quick-questions`, { method: "DELETE" }).then(() => setDone(true))}>
        {t("quickChange.reset")}
      </Button>
      {done && (
        <span role="status" className="text-ok">
          {t("quickChange.resetDone")}
        </span>
      )}
    </>
  );
}

/** The quick test against the run before it that was asked the same questions: up, down or the same. */
function QuickChange({ change }: { change: NonNullable<NonNullable<TrainRun["quick_test"]>["change"]> }) {
  const { t } = useTranslation();
  const sign = (v: number) => (v > 0 ? `+${v}` : `${v}`);
  const score = change.good + change.lao + (change.grade ?? 0);
  const tone = score > 0 ? "ok" : score < 0 ? "warn" : "default";
  return (
    <Pill tone={tone} title={t("quickChange.hint", { run: change.vs })}>
      {score > 0 ? "▲" : score < 0 ? "▼" : "="} {t("quickChange.pill", { run: change.vs, good: sign(change.good), lao: sign(change.lao) })}
      {change.grade != null && ` · ${t("quickChange.grade", { grade: sign(change.grade) })}`}
    </Pill>
  );
}

function AdviceButton({ action, onPreset, onData }: { action: Partial<TrainBody> | "data" | null; onPreset: (body: Partial<TrainBody>) => void; onData: () => void }) {
  const { t } = useTranslation();
  if (!action) return null;
  return action === "data" ? (
    <button type="button" className="text-acc underline-offset-2 hover:underline" onClick={onData}>
      {t("runAdvice.openData")}
    </button>
  ) : (
    <button type="button" className="text-acc underline-offset-2 hover:underline" title={t("runAdvice.applyHint")} onClick={() => onPreset(action)}>
      {t("runAdvice.apply")}
    </button>
  );
}

/** The change a tip suggests, as settings for the form (the run's own, changed), or "data" when
 * more or better data is the fix. Nothing for a tip with no single change to make. */
function adviceAction(tip: RunTip, run: TrainRun): Partial<TrainBody> | "data" | null {
  const same = { ...sameSettings(run), from_run: null, method: "sft" as const };
  const epochs = typeof run.config?.epochs === "number" ? run.config.epochs : 1;
  const lr = typeof run.config?.learning_rate === "number" ? run.config.learning_rate : 2e-4;
  const round = (v: number) => Math.round(v * 10) / 10;
  switch (tip.code) {
    case "memorized":
    case "repeating":
      return { ...same, max_steps: -1, epochs: Math.max(1, round(epochs / 2)), early_stop: true };
    case "eval_rose":
      return { ...same, max_steps: tip.params.step, early_stop: true };
    case "underfit":
      return { ...same, max_steps: -1, epochs: Math.min(20, round(epochs * 1.5)), learning_rate: Math.min(0.01, lr * 1.5) };
    case "gap":
    case "few_data":
    case "not_lao":
    case "weak":
      return "data";
    default:
      return null;
  }
}

/** What to try in the next run, read from a finished run (rules of thumb, see run_advice.py),
 * each with the button that does it: fill the form with the changed settings, or open the data. */
function RunAdvice({ run, onPreset, onData }: { run: TrainRun; onPreset: (body: Partial<TrainBody>) => void; onData: () => void }) {
  const { t } = useTranslation();
  const tips = run.advice;
  if (!tips?.length) return null;
  const ok = tips.length === 1 && tips[0].code === "looks_good";
  return (
    <div className="grid gap-0.5 rounded-md bg-acc-soft/40 px-2 py-1" role="note" aria-label={t("runAdvice.title")}>
      <span className="text-xs font-semibold text-mute">{t("runAdvice.title")}</span>
      <ul className="grid list-disc gap-0.5 ps-5">
        {tips.map((tip) => (
          <li key={tip.code} className={ok ? "text-ok wrap-anywhere" : "wrap-anywhere"}>
            {t(`runAdvice.${tip.code}`, tip.params)} <AdviceButton action={run.config?.base_model ? adviceAction(tip, run) : null} onPreset={onPreset} onData={onData} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Start this run later, at a chosen time (e.g. at night): only while the app runs. */
function ScheduleTraining({ ai, body, disabled }: { ai: MyAI; body: TrainBody; disabled: boolean }) {
  const { t } = useTranslation();
  const [at, setAt] = useState("");
  const schedule = useScheduleTraining(ai.id);
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center gap-2" title={t("trainLater.hint")}>
        <span>{t("trainLater.label")}</span>
        <Input type="datetime-local" className="w-56" aria-label={t("trainLater.time")} value={at} onChange={(e) => setAt(e.target.value)} />
        <Button
          size="sm"
          disabled={disabled || !at || schedule.isPending}
          // the input is in this PC's local time; the app server keeps UTC
          onClick={() => (askToNotify(), schedule.mutate({ train: body, at: new Date(at).toISOString() }))}
        >
          {t("trainLater.button")}
        </Button>
      </div>
      {schedule.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, schedule.error)}</p>}
    </div>
  );
}

/** The run set to start later (any AI), or how it went: cancel it, or dismiss the result. */
function ScheduledRun() {
  const { t, i18n } = useTranslation();
  const s = useTrainSchedule().data?.schedule;
  const cancel = useCancelSchedule();
  if (!s) return null;
  const when = formatDateTime(s.at, i18n.language);
  return (
    <div className={s.status === "waiting" || s.status === "started" ? "flex flex-wrap items-center gap-2" : "flex flex-wrap items-center gap-2 text-warn"} role="status">
      <span className="wrap-anywhere">
        {s.status === "failed" && s.error
          ? t("trainLater.failed", { name: s.ai_name, when, error: errorText(t, s.error.code, s.error.params) })
          : t(`trainLater.${s.status}`, { name: s.ai_name, when, run: s.run ?? "" })}
      </span>
      <Button size="sm" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
        {s.status === "waiting" ? t("trainLater.cancel") : t("trainLater.dismiss")}
      </Button>
    </div>
  );
}

/** The same questions answered at each checkpoint, side by side: how the answers changed while
 * it trained (what loss cannot show). Only for runs started with "ask at every checkpoint". */
function SampleAnswers({ aiId, run }: { aiId: string; run: string }) {
  const { t } = useTranslation();
  const rows = (useSamples(aiId, run, true).data ?? []).slice(-SAMPLE_STEPS);
  if (!rows.length) return null;
  const prompts = rows[rows.length - 1].answers.map((a) => a.prompt);
  return (
    <section className="grid gap-1" aria-label={t("samples.title")}>
      <span className="font-semibold">{t("samples.title")}</span>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[12px]">
          <thead className="text-mute">
            <tr>
              <th className="px-1.5 font-normal">{t("samples.question")}</th>
              {rows.map((r) => (
                <th key={r.step} className="px-1.5 font-normal">
                  {t("samples.atStep", { step: r.step })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {prompts.map((p) => (
              <tr key={p} className="border-t border-line align-top">
                <td className="px-1.5 py-1 font-semibold wrap-anywhere">{p}</td>
                {rows.map((r) => (
                  <td key={r.step} className="px-1.5 py-1 wrap-anywhere">
                    <span className="line-clamp-4">{r.answers.find((a) => a.prompt === p)?.answer ?? "–"}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The checkpoints a run kept (the newest and the best): validation loss, size, and a new run
 * that starts from one of them. */
function CheckpointList({ aiId, run, busy, onStart }: { aiId: string; run: TrainRun; busy: boolean; onStart: (step: number) => void }) {
  const { t, i18n } = useTranslation();
  const list = useCheckpoints(aiId, run.run, true).data ?? [];
  if (!list.length) return null;
  return (
    <section className="grid gap-1" aria-label={t("checkpoints.title")}>
      <span className="font-semibold">{t("checkpoints.title")}</span>
      <table className="w-full text-left text-[12px]">
        <thead className="text-mute">
          <tr>
            <th className="px-1.5 font-normal">{t("checkpoints.step")}</th>
            <th className="px-1.5 font-normal">{t("checkpoints.val")}</th>
            <th className="px-1.5 font-normal">{t("checkpoints.size")}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.step} className="border-t border-line">
              <td className="px-1.5 py-1 tabular-nums">
                {c.step} {c.best && <Pill tone="ok">{t("checkpoints.best")}</Pill>}
              </td>
              <td className="px-1.5 py-1 tabular-nums">{c.eval_loss != null ? formatNumber(c.eval_loss, i18n.language, 3) : "–"}</td>
              <td className="px-1.5 py-1 tabular-nums">{formatGB(c.bytes, i18n.language, 2)} GB</td>
              <td className="px-1.5 py-1 text-right">
                {c.adapter && run.base_model && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => onStart(c.step)}>
                    {t("checkpoints.start")}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** A bigger model (the teacher: the AI's own, or one picked here) scores the quick test answers
 * against the data's answers: whether the run answers correctly, not only in the right language. */
function GradeButton({ ai, busy, onGrade }: { ai: MyAI; busy: boolean; onGrade: (provider: string, model: string) => void }) {
  const { t } = useTranslation();
  const [provider, setProvider] = useState<"lmstudio" | "ollama">(ai.teacher_provider === "ollama" ? "ollama" : "lmstudio");
  const [model, setModel] = useState(ai.teacher_provider === "lmstudio" || ai.teacher_provider === "ollama" ? (ai.teacher_model ?? "") : "");
  const listed = useModels(provider).data;
  const models = Array.isArray(listed) ? listed : [];
  return (
    <div className="flex flex-wrap items-center gap-2" title={t("grade.hint")}>
      <span>{t("grade.label")}</span>
      <Select value={provider} aria-label={t("grade.provider")} onChange={(e) => (setProvider(e.target.value as "lmstudio" | "ollama"), setModel(""))}>
        <option value="lmstudio">LM Studio</option>
        <option value="ollama">Ollama</option>
      </Select>
      <Select className="max-w-56" value={model} aria-label={t("grade.model")} onChange={(e) => setModel(e.target.value)}>
        <option value="">{t("gen.pickModel")}</option>
        {models.map((m) => (
          <option key={m.name} value={m.name}>
            {m.name}
          </option>
        ))}
      </Select>
      <Button size="sm" disabled={!model || busy} onClick={() => onGrade(provider, model)}>
        {busy ? t("grade.running") : t("grade.button")}
      </Button>
    </div>
  );
}

/** The answers of a quick test, each with what was wrong with it. */
function QuickTestResult({ result }: { result: QuickTest }) {
  const { t } = useTranslation();
  const ok = result.good === result.answers.length && result.lao * 2 >= result.answers.length;
  return (
    <section className="grid gap-1 rounded-md border border-line p-2" aria-label={t("quickTest.button")} role="status">
      <p className={ok ? "text-ok wrap-anywhere" : "text-warn wrap-anywhere"}>
        {ok ? t("quickTest.allGood") : result.repeating > 0 ? t("quickTest.loops", { count: result.repeating }) : t("quickTest.notAllGood")}
      </p>
      <ol className="grid gap-1 text-[12px]">
        {result.answers.map((a, i) => (
          <li key={i} className="grid gap-0.5 border-t border-line pt-1">
            <span className="font-semibold wrap-anywhere">{a.question}</span>
            <span className="line-clamp-3 text-mute wrap-anywhere">{a.answer || "—"}</span>
            <span className="flex flex-wrap gap-1">
              {a.problems.map((p) => (
                <Pill key={p} tone="warn">
                  {t(`quickTest.problem.${p}`)}
                </Pill>
              ))}
              {a.language && <Pill>{t(`quickTest.lang.${a.language}`)}</Pill>}
              {a.grade != null && (
                <Pill tone={a.grade >= 4 ? "ok" : "warn"} title={a.reference ? t("grade.reference", { text: a.reference.slice(0, 300) }) : undefined}>
                  {t("grade.score", { score: a.grade })}
                </Pill>
              )}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Train the same data on another base model right after this one (one run after the other),
 * to see which base suits the AI; each run gets its quick test. */
function CompareWith({ base, value, onChange, disabled }: { base: string; value: string; onChange: (v: string) => void; disabled: boolean }) {
  const { t } = useTranslation();
  const models = (useBaseModels().data ?? []).filter((m) => m.repo !== base);
  if (disabled || !models.length) return null;
  return (
    <label className="grid gap-1">
      <span>{t("compareBases.label")}</span>
      <Select className="max-w-full justify-self-start" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{t("compareBases.none")}</option>
        {models.map((m) => (
          <option key={m.repo} value={m.repo}>
            {m.repo}
          </option>
        ))}
      </Select>
      {value && <span className="text-mute wrap-anywhere">{t("compareBases.hint", { other: value })}</span>}
    </label>
  );
}

/** The training form filled with a run's settings (to start it again as a new run). */
function sameSettings(r: TrainRun): Partial<TrainBody> {
  const c = r.config ?? {};
  const num = (k: string) => (typeof c[k] === "number" ? (c[k] as number) : undefined);
  const body: Partial<TrainBody> = {
    base_model: String(c.base_model),
    method: c.method === "dpo" ? "dpo" : "sft",
    from_run: typeof c.from_run === "string" ? c.from_run : null,
    max_steps: num("max_steps"),
    epochs: num("epochs"),
    max_seq_length: num("max_seq_length"),
    lora_r: num("lora_r"),
    learning_rate: num("learning_rate"),
    beta: num("beta"),
    quant: (c.quant as TrainBody["quant"]) ?? undefined,
    general_mix: (num("general_mix") as TrainBody["general_mix"]) ?? undefined,
  };
  return Object.fromEntries(Object.entries(body).filter(([, v]) => v !== undefined)) as Partial<TrainBody>;
}

/** Delete a run (its GGUF, checkpoints and trained version), after showing what goes. */
function DeleteRun({ aiId, run, disabled }: { aiId: string; run: string; disabled: boolean }) {
  const { t, i18n } = useTranslation();
  const del = useDeleteRun(aiId);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof deleteRunPreview>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!preview)
    return (
      <>
        <Button
          size="sm"
          variant="danger"
          disabled={disabled}
          aria-label={t("myai.runs.deleteRun", { run })}
          onClick={() => (setError(null), deleteRunPreview(aiId, run).then(setPreview, (e) => setError(errorMessage(t, e))))}
        >
          {t("myai.delete")}
        </Button>
        {error && <span className="w-full text-rec wrap-anywhere">{error}</span>}
      </>
    );
  return (
    <div role="alertdialog" aria-label={t("myai.runs.deleteRun", { run })} className="flex w-full flex-wrap items-center gap-2 rounded-md border border-rec p-2">
      <span className="wrap-anywhere">
        {t("myai.runs.deleteWhat", { size: formatGB(preview.bytes, i18n.language, 2) })}
        {preview.chats > 0 && ` ${t("myai.runs.deleteChats", { count: preview.chats })}`}
      </span>
      <Button size="sm" variant="danger" disabled={del.isPending} onClick={() => del.mutate(run, { onSuccess: () => setPreview(null) })}>
        {t("myai.deleteYes")}
      </Button>
      <Button size="sm" onClick={() => setPreview(null)}>
        {t("common.cancel")}
      </Button>
      {del.isError && <span className="w-full text-rec wrap-anywhere">{errorMessage(t, del.error)}</span>}
    </div>
  );
}

/** The same steps by hand in PowerShell (docs/TRAINING_EXPERIMENT.md). */
function ManualSteps({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  // the training environment's real Python (in the data folder, shared by web and desktop)
  const python = useTraining().data?.python ?? "python";
  const py = `"${python}"`;
  const venv = python.replace(/[\\/]Scripts[\\/]python\.exe$/i, "");
  const steps = [
    { title: t("myai.trainSteps.setup"), cmd: `powershell -ExecutionPolicy Bypass -File training\\setup_env.ps1 -Venv "${venv}"` },
    { title: t("myai.trainSteps.prepare"), cmd: `${py} -m training.prepare --ai "${ai.folder}" --input <dataset.jsonl> --exclude <eval.jsonl>` },
    { title: t("myai.trainSteps.train"), cmd: `${py} -m training.train_sft --config "${ai.folder}\\training\\run-001\\config.json"` },
    { title: t("myai.trainSteps.export"), cmd: `${py} -m training.export --ai "${ai.folder}" --run run-001` },
  ];
  return (
    <details className="rounded-lg border border-line bg-panel px-3.5 py-2">
      <summary className="cursor-pointer text-mute">{t("myai.trainManual")}</summary>
      <p className="my-1.5 text-mute wrap-anywhere">{t("myai.trainIntro")}</p>
      <ol className="grid gap-2">
        {steps.map((s, i) => (
          <li key={i} className="grid gap-1">
            <span className="wrap-anywhere">
              {i + 1}. {s.title}
            </span>
            <div className="flex items-start gap-1.5">
              <code className="min-w-0 flex-1 rounded bg-code px-2 py-1 text-code-ink wrap-anywhere">{s.cmd}</code>
              <CopyButton text={s.cmd} label={t("myai.copyCommand")} className="px-2 py-0.5 text-xs" />
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}

/** Where a new run starts: new adapters on the base model, or a finished run's adapter trained
 * further (same base model; its LoRA rank is kept). */
function StartFrom({
  aiId,
  runs,
  value,
  step,
  onChange,
}: {
  aiId: string;
  runs: TrainRun[];
  value: string | null;
  step: number | null;
  onChange: (run: string | null) => void;
}) {
  const { t } = useTranslation();
  const fresh = useRunNewData(aiId, value).data;
  return (
    <div className="grid gap-1">
      <label className="flex min-w-0 flex-wrap items-center gap-2">
        <span>{t("myai.fromRun.label")}</span>
        <Select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="max-w-full">
          <option value="">{t("myai.fromRun.base")}</option>
          {runs.map((r) => (
            <option key={r.run} value={r.run}>
              {t("myai.fromRun.run", { run: r.run })}
            </option>
          ))}
        </Select>
      </label>
      <span className="text-mute wrap-anywhere">{value ? t("myai.fromRun.hintRun", { run: value }) : t("myai.fromRun.hintBase")}</span>
      {value && step && <span className="wrap-anywhere">{t("checkpoints.fromStep", { run: value, step })}</span>}
      {value && fresh && (
        <span role="status" className={fresh.known && fresh.new === 0 ? "text-warn wrap-anywhere" : "text-mute wrap-anywhere"}>
          {!fresh.known
            ? t("continueTrain.unknown", { run: value, total: fresh.total })
            : fresh.new === 0
              ? t("continueTrain.allSeen", { run: value })
              : t("continueTrain.counts", { fresh: fresh.new, seen: fresh.seen, run: value })}
        </span>
      )}
    </div>
  );
}

/** The usual order of work, folded: a first run, more runs on new data, DPO, then the board. */
function TrainSteps() {
  const { t } = useTranslation();
  return (
    <details className="rounded-lg border border-line bg-panel px-3.5 py-2">
      <summary className="cursor-pointer font-semibold">{t("trainSteps.title")}</summary>
      <ol className="mt-1.5 grid list-decimal gap-1 ps-5">
        {(["first", "more", "dpo", "board"] as const).map((k) => (
          <li key={k} className="wrap-anywhere">
            <span className="font-semibold">{t(`trainSteps.${k}.title`)}</span> <span className="text-mute">{t(`trainSteps.${k}.text`)}</span>
          </li>
        ))}
      </ol>
      <TrainGuide />
    </details>
  );
}

const GUIDE_BEFORE = ["data", "language", "system", "start"] as const;
const GUIDE_READ = ["quick", "chart", "memorized"] as const;
const GUIDE_PROBLEMS = ["language", "loop", "mixed", "memorized", "flat", "gpu"] as const;

/** What to check before a run, how to read its results, and the usual problems with their fix
 * (rules of thumb, said so: not fixed limits). */
function TrainGuide() {
  const { t } = useTranslation();
  return (
    <div className="mt-3 grid gap-3">
      <section className="grid gap-1" aria-label={t("trainGuide.before.title")}>
        <h4 className="font-semibold">{t("trainGuide.before.title")}</h4>
        <ul className="grid list-disc gap-0.5 ps-5">
          {GUIDE_BEFORE.map((k) => (
            <li key={k} className="wrap-anywhere">
              {t(`trainGuide.before.${k}`)}
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-1" aria-label={t("trainGuide.read.title")}>
        <h4 className="font-semibold">{t("trainGuide.read.title")}</h4>
        <ul className="grid list-disc gap-0.5 ps-5">
          {GUIDE_READ.map((k) => (
            <li key={k} className="wrap-anywhere">
              {t(`trainGuide.read.${k}`)}
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-1" aria-label={t("trainGuide.problems.title")}>
        <h4 className="font-semibold">{t("trainGuide.problems.title")}</h4>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[12px]">
            <thead className="text-mute">
              <tr>
                {(["sign", "cause", "fix"] as const).map((c) => (
                  <th key={c} className="px-1.5 py-1 font-normal">
                    {t(`trainGuide.problems.col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {GUIDE_PROBLEMS.map((k) => (
                <tr key={k} className="border-t border-line align-top">
                  {(["sign", "cause", "fix"] as const).map((c) => (
                    <td key={c} className="px-1.5 py-1 wrap-anywhere">
                      {t(`trainGuide.problems.${k}.${c}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="text-xs text-mute wrap-anywhere">{t("trainGuide.note")}</p>
    </div>
  );
}

/** The time now, read again every `ms` (render stays pure: the clock is state). */
function useClock(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Time so far, time left at the pace so far, and the passes over the data. */
function LiveTimes({ job }: { job: TrainJob }) {
  const { t, i18n } = useTranslation();
  const now = useClock(15_000);
  const pace = timeLeft(job.elapsed, job.step, job.max_steps);
  if (job.elapsed == null && job.epoch == null) return null;
  return (
    <span className="text-mute">
      {[
        job.elapsed != null && t("myai.live.elapsed", { time: formatDuration(job.elapsed) }),
        pace && job.status === "running" && t("myai.live.left", { time: formatDuration(pace.left), pace: formatNumber(pace.perStep, i18n.language, 1) }),
        // the clock time it should end at, at the pace so far
        pace &&
          job.status === "running" &&
          t("myai.live.endsAt", { time: new Date(now + pace.left * 1000).toLocaleTimeString(i18n.language, { hour: "2-digit", minute: "2-digit" }) }),
        job.epoch != null && t("myai.live.epoch", { epoch: formatNumber(job.epoch, i18n.language, 2) }),
      ]
        .filter(Boolean)
        .join(" · ")}
    </span>
  );
}

/** The validation loss turned up while the training loss kept falling: stopping now is usual. */
function OverfitWarning({ history }: { history: LossPoint[] }) {
  const { t, i18n } = useTranslation();
  const o = overfitting(history);
  if (!o) return null;
  const n = (v: number) => formatNumber(v, i18n.language, 3);
  return <p className="text-warn wrap-anywhere">{t("myai.live.overfit", { step: o.bestStep, best: n(o.best), latest: n(o.latest) })}</p>;
}

const HELP_FIELDS = ["steps", "epochs", "length", "lora"] as const;
const HELP_RECIPES = ["test", "real", "small"] as const;

/** What each training number means and what to start with (folded until opened). */
export function SettingsHelp() {
  const { t } = useTranslation();
  return (
    <details className="rounded-md border border-line px-2.5 py-1.5">
      <summary className="cursor-pointer font-semibold">{t("trainHelp.title")}</summary>
      <dl className="mt-2 grid gap-2">
        {HELP_FIELDS.map((f) => (
          <div key={f} className="grid gap-0.5">
            <dt className="font-semibold">{t(`trainHelp.${f}.name`)}</dt>
            <dd className="text-mute wrap-anywhere">{t(`trainHelp.${f}.what`)}</dd>
            <dd className="wrap-anywhere">{t(`trainHelp.${f}.set`)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 font-semibold">{t("trainHelp.recipes")}</p>
      <ul className="ms-4 grid list-disc gap-0.5">
        {HELP_RECIPES.map((r) => (
          <li key={r} className="wrap-anywhere">
            {t(`trainHelp.recipe.${r}`)}
          </li>
        ))}
      </ul>
      <p className="mt-2 text-mute wrap-anywhere">{t("trainHelp.suggested")}</p>
    </details>
  );
}
