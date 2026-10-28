// Training parts used by TrainingPanel: the method (SFT or DPO), suggested settings, the
// experiment log (a note per run, two runs side by side) and the forgetting check.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useModels } from "@/api/chats";
import { errorMessage } from "@/api/client";
import {
  type MyAI,
  type TrainBody,
  type TrainCheck,
  type TrainRun,
  useDpoPairs,
  useGeneralMix,
  useGeneralMixActions,
  useForgettingCheck,
  useForgettingReport,
  useSaveRunNote,
} from "@/api/myai";
import { useRunAction } from "@/api/evals";
import { type TargetProvider, useTargetModels, useTargetProviders } from "@/api/llama";
import { useSettings, useUpdateSettings } from "@/api/settings";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

/** SFT (questions and answers) or DPO (which of two answers is better, from the Review page). */
export function MethodPicker({ ai, form, onChange }: { ai: MyAI; form: TrainBody; onChange: (f: TrainBody) => void }) {
  const { t, i18n } = useTranslation();
  const dpo = form.method === "dpo";
  const pairs = useDpoPairs(ai.id, dpo).data;
  return (
    <div className="grid gap-1.5">
      <label className="flex flex-wrap items-center gap-2">
        {t("train15.method")}
        <Select
          value={form.method ?? "sft"}
          onChange={(e) => {
            const method = e.target.value as "sft" | "dpo";
            // DPO moves the model only a little: a much lower learning rate is the usual choice
            onChange({ ...form, method, learning_rate: method === "dpo" ? 5e-6 : 2e-4, beta: method === "dpo" ? 0.1 : undefined });
          }}
        >
          <option value="sft">{t("train15.sft")}</option>
          <option value="dpo">{t("train15.dpo")}</option>
        </Select>
      </label>
      {dpo && (
        <div className="grid gap-1">
          <span className="text-mute wrap-anywhere">{t("train15.dpoHint")}</span>
          {pairs && (
            <span className={pairs.pairs > 0 ? "" : "text-warn"}>
              {pairs.pairs > 0 ? t("train15.dpoPairs", { count: pairs.pairs }) : t("train15.dpoNoPairs")}
            </span>
          )}
          <label className="flex items-center gap-2">
            {t("train15.beta")}
            <Input
              type="number"
              className="w-24"
              min={0.01}
              max={1}
              step={0.05}
              value={form.beta ?? 0.1}
              onChange={(e) => onChange({ ...form, beta: Number(e.target.value) })}
            />
            <span className="text-mute">{t("train15.betaHint", { lr: formatNumber(form.learning_rate ?? 5e-6, i18n.language, 6) })}</span>
          </label>
        </div>
      )}
    </div>
  );
}

// bits per weight of each GGUF type (llama.cpp's figures, rounded): the size relative to Q4_K_M
const QUANT_BITS = { q4_k_m: 4.8, q5_k_m: 5.7, q8_0: 8.5, f16: 16 } as const;

/** One written form for Lao spellings when the data is prepared (a setting). */
export function LaoNormalizeSwitch() {
  const { t } = useTranslation();
  const values = useSettings().data?.values;
  const update = useUpdateSettings();
  if (!values) return null;
  return (
    <label className="flex items-center gap-1.5" title={t("train17.laoHint")}>
      <input
        type="checkbox"
        checked={values["training.lao_normalize"] ?? true}
        onChange={(e) => update.mutate({ "training.lao_normalize": e.target.checked })}
      />
      {t("train17.lao")}
    </label>
  );
}

/** The graphics card limits a run stops at by itself (saved, like Stop); 0 is off. */
export function AutoStopLimits() {
  const { t } = useTranslation();
  const values = useSettings().data?.values;
  const update = useUpdateSettings();
  if (!values) return null;
  const pick = (key: "training.stop_gpu_temp" | "training.stop_vram_pct", options: number[], unit: string) => (
    <Select aria-label={t(`autoStop.${key === "training.stop_gpu_temp" ? "temp" : "vram"}`)} value={values[key] ?? 0} onChange={(e) => update.mutate({ [key]: Number(e.target.value) })}>
      {options.map((v) => (
        <option key={v} value={v}>
          {v === 0 ? t("autoStop.off") : `${v}${unit}`}
        </option>
      ))}
    </Select>
  );
  return (
    <div className="flex flex-wrap items-center gap-2" title={t("autoStop.hint")}>
      <span>{t("autoStop.title")}</span>
      <span>{t("autoStop.temp")}</span>
      {pick("training.stop_gpu_temp", [80, 85, 90, 0], "°C")}
      <span>{t("autoStop.vram")}</span>
      {pick("training.stop_vram_pct", [95, 97, 99, 0], "%")}
    </div>
  );
}

/** Which GGUF the run is exported to. Higher bits stay closer to the trained model. */
export function QuantPicker({ form, onChange }: { form: TrainBody; onChange: (f: TrainBody) => void }) {
  const { t, i18n } = useTranslation();
  const quant = form.quant ?? "q4_k_m";
  return (
    <label className="flex flex-wrap items-center gap-2">
      {t("train16.quant")}
      <Select value={quant} onChange={(e) => onChange({ ...form, quant: e.target.value as NonNullable<TrainBody["quant"]> })}>
        {(Object.keys(QUANT_BITS) as (keyof typeof QUANT_BITS)[]).map((q) => (
          <option key={q} value={q}>
            {t(`train16.quants.${q}`, { size: formatNumber(QUANT_BITS[q] / QUANT_BITS.q4_k_m, i18n.language, 1) })}
          </option>
        ))}
      </Select>
      <span className="w-full text-mute wrap-anywhere">{t("train16.quantHint")}</span>
    </label>
  );
}

const MIX_SHARES = [0, 0.1, 0.2] as const;

/** General answers mixed into the train split so the model keeps what it could do. */
export function GeneralMixPicker({ ai, form, onChange }: { ai: MyAI; form: TrainBody; onChange: (f: TrainBody) => void }) {
  const { t } = useTranslation();
  const sft = (form.method ?? "sft") === "sft";
  const status = useGeneralMix(ai.id, sft).data;
  const actions = useGeneralMixActions(ai.id);
  const [provider, setProvider] = useState<ProviderName>("lmstudio");
  const [model, setModel] = useState("");
  const listed = useModels(provider).data;
  const models = Array.isArray(listed) ? listed : [];
  if (!sft) return null;
  const job = status?.job;
  const running = job?.state === "running";
  const ready = (status?.rows ?? 0) > 0;
  return (
    <div className="grid gap-1.5">
      <label className="flex flex-wrap items-center gap-2">
        {t("train16.mix")}
        <Select
          value={String(form.general_mix ?? 0)}
          onChange={(e) => onChange({ ...form, general_mix: Number(e.target.value) as NonNullable<TrainBody["general_mix"]> })}
        >
          {MIX_SHARES.map((s) => (
            <option key={s} value={s} disabled={s > 0 && !ready}>
              {s === 0 ? t("train16.mixNone") : t("train16.mixShare", { percent: s * 100 })}
            </option>
          ))}
        </Select>
        <span className="w-full text-mute wrap-anywhere">{t("train16.mixHint")}</span>
      </label>
      <details>
        <summary className="cursor-pointer text-mute">
          {ready ? t("train16.mixReady", { count: status?.rows ?? 0, model: status?.model ?? "" }) : t("train16.mixNoAnswers")}
        </summary>
        <div className="mt-1 grid gap-1.5">
          <span className="text-mute wrap-anywhere">{t("train16.mixBuildHint", { count: status?.prompts ?? 0 })}</span>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={provider} onChange={(e) => (setProvider(e.target.value as ProviderName), setModel(""))}>
              <option value="lmstudio">LM Studio</option>
              <option value="ollama">Ollama</option>
            </Select>
            <Select className="max-w-64" value={model} onChange={(e) => setModel(e.target.value)} aria-label={t("train16.mixModel")}>
              <option value="">{t("train16.mixModel")}</option>
              {models.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </Select>
            {running ? (
              <Button size="sm" variant="ghost" onClick={() => actions.cancel.mutate()}>
                {t("common.cancel")}
              </Button>
            ) : (
              <Button size="sm" disabled={!model || actions.build.isPending} onClick={() => actions.build.mutate({ provider, model })}>
                {ready ? t("train16.mixRebuild") : t("train16.mixBuild")}
              </Button>
            )}
          </div>
          {running && job && (
            <span role="status" className="text-mute">
              {t("train16.mixProgress", { done: job.done, total: job.total })}
            </span>
          )}
          {job?.state === "failed" && job.error && <p className="text-rec wrap-anywhere">{t(`errors.${job.error}`, { model: job.model })}</p>}
          {actions.build.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.build.error)}</p>}
        </div>
      </details>
    </div>
  );
}

/** "Use suggested settings": epochs, length and rank that usually suit this data on this card. */
export function SuggestedSettings({ check, form, onChange }: { check: TrainCheck | undefined; form: TrainBody; onChange: (f: TrainBody) => void }) {
  const { t, i18n } = useTranslation();
  const s = check?.suggested;
  if (!s) return null;
  const same = form.epochs === s.epochs && form.max_seq_length === s.max_seq_length && form.lora_r === s.lora_r && form.max_steps === -1;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md border border-line p-2">
      <span className="min-w-0 flex-1 wrap-anywhere">
        {t("train15.suggested", {
          epochs: formatNumber(s.epochs, i18n.language, 0),
          length: s.max_seq_length,
          rank: s.lora_r,
          records: s.basis.records,
        })}
      </span>
      <Button
        size="sm"
        disabled={same}
        onClick={() =>
          onChange({
            ...form,
            epochs: s.epochs,
            max_seq_length: s.max_seq_length,
            lora_r: s.lora_r,
            max_steps: -1, // epochs decide the length of the run
            ...(form.method === "dpo" ? {} : { learning_rate: s.learning_rate }),
          })
        }
      >
        {same ? t("train15.suggestedUsed") : t("train15.useSuggested")}
      </Button>
      <span className="w-full text-xs text-mute">{t("train15.suggestedNote")}</span>
    </div>
  );
}

/** One run's extra facts: method, best checkpoint, and the user's note. */
export function RunDetails({ aiId, run }: { aiId: string; run: TrainRun }) {
  const { t, i18n } = useTranslation();
  const save = useSaveRunNote(aiId);
  const [note, setNote] = useState<string | null>(null);
  const text = note ?? run.note ?? "";
  return (
    <div className="grid w-full gap-1 text-[12px]">
      <div className="flex flex-wrap items-center gap-2">
        {run.method === "dpo" && <Pill>{t("train15.dpoPill")}</Pill>}
        {(run.near_duplicates?.count ?? 0) > 0 && (
          <Pill tone="warn" title={(run.near_duplicates?.examples ?? []).map((e) => `${e.test} ≈ ${e.train}`).join("\n")}>
            {t("train16.nearDuplicates", { count: run.near_duplicates!.count })}
          </Pill>
        )}
        {(run.lao_normalized?.changes ?? 0) > 0 && (
          <Pill title={t("train17.laoHint")}>{t("train17.laoChanged", { count: run.lao_normalized!.changes })}</Pill>
        )}
        {run.best && (
          <span className="text-mute">
            {t("train15.best", { step: run.best.step, loss: run.best.eval_loss != null ? formatNumber(run.best.eval_loss, i18n.language, 3) : "?" })}
          </span>
        )}
      </div>
      <details>
        <summary className="cursor-pointer text-mute">{run.note ? t("train15.noteEdit") : t("train15.noteAdd")}</summary>
        <div className="mt-1 grid gap-1">
          <Textarea
            rows={3}
            value={text}
            maxLength={4000}
            aria-label={t("train15.noteLabel", { run: run.run })}
            placeholder={t("train15.notePlaceholder")}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button size="sm" className="justify-self-start" disabled={save.isPending || note === null} onClick={() => save.mutate({ run: run.run, note: text }, { onSuccess: () => setNote(null) })}>
            {t("train15.noteSave")}
          </Button>
        </div>
      </details>
      {run.note && note === null && <p className="text-mute italic wrap-anywhere">{run.note}</p>}
    </div>
  );
}

const SHOWN: [string, string][] = [
  ["base_model", "train15.cmp.base"],
  ["method", "train15.cmp.method"],
  ["epochs", "train15.cmp.epochs"],
  ["max_steps", "train15.cmp.steps"],
  ["max_seq_length", "train15.cmp.length"],
  ["lora_r", "train15.cmp.rank"],
  ["learning_rate", "train15.cmp.lr"],
  ["beta", "train15.cmp.beta"],
  ["from_run", "train15.cmp.from"],
];

/** Two runs side by side: settings, data and results; what differs is marked. */
export function CompareRuns({ runs }: { runs: TrainRun[] }) {
  const { t, i18n } = useTranslation();
  const finished = runs.filter((r) => r.config);
  const [a, setA] = useState(finished[1]?.run ?? "");
  const [b, setB] = useState(finished[0]?.run ?? "");
  if (finished.length < 2) return null;
  const ra = finished.find((r) => r.run === a);
  const rb = finished.find((r) => r.run === b);
  const v = (x: unknown) => (x === null || x === undefined || x === "" ? "–" : String(x));
  const rows: { label: string; left: string; right: string }[] = [];
  if (ra && rb) {
    for (const [key, label] of SHOWN) rows.push({ label: t(label), left: v(ra.config?.[key] ?? (key === "method" ? ra.method : null)), right: v(rb.config?.[key] ?? (key === "method" ? rb.method : null)) });
    rows.push({ label: t("train15.cmp.data"), left: v(ra.data?.train), right: v(rb.data?.train) });
    // the fingerprint of the exact training file (first 8 characters of its SHA-256)
    const sha = (r: TrainRun) => {
      const files = r.snapshot ?? {};
      const main = files["train.jsonl"] ?? files["dpo.jsonl"];
      return main ? main.sha256.slice(0, 8) : "–";
    };
    rows.push({ label: t("train16.cmp.dataHash"), left: sha(ra), right: sha(rb) });
    const loss = (r: TrainRun, k: "train_loss" | "eval_loss") => (r.metrics[k] != null ? formatNumber(r.metrics[k]!, i18n.language, 3) : "–");
    rows.push({ label: t("train15.cmp.trainLoss"), left: loss(ra, "train_loss"), right: loss(rb, "train_loss") });
    rows.push({ label: t("train15.cmp.evalLoss"), left: loss(ra, "eval_loss"), right: loss(rb, "eval_loss") });
    rows.push({ label: t("train15.cmp.note"), left: v(ra.note), right: v(rb.note) });
  }
  const changed = rows.slice(0, SHOWN.length + 1).filter((r) => r.left !== r.right).length;
  return (
    <details className="rounded-md border border-line p-2">
      <summary className="cursor-pointer font-semibold">{t("train15.compareTitle")}</summary>
      <div className="mt-2 grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[
            [a, setA],
            [b, setB],
          ].map(([value, set], i) => (
            <Select key={i} aria-label={t("train15.compareRun", { n: i + 1 })} value={value as string} onChange={(e) => (set as (s: string) => void)(e.target.value)}>
              {finished.map((r) => (
                <option key={r.run} value={r.run}>
                  {r.run}
                </option>
              ))}
            </Select>
          ))}
        </div>
        {ra && rb && (
          <>
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr className="text-mute">
                  <th className="py-0.5 pe-2 font-normal" />
                  <th className="py-0.5 pe-2 font-semibold">{ra.run}</th>
                  <th className="py-0.5 font-semibold">{rb.run}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className={r.left !== r.right ? "bg-acc-soft" : undefined}>
                    <th scope="row" className="py-0.5 pe-2 font-normal text-mute">
                      {r.label}
                    </th>
                    <td className="py-0.5 pe-2 wrap-anywhere">{r.left}</td>
                    <td className="py-0.5 wrap-anywhere">{r.right}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {changed > 1 && <p className="text-warn wrap-anywhere">{t("train15.manyChanges", { count: changed })}</p>}
          </>
        )}
      </div>
    </details>
  );
}

/** Forgetting check for one trained run: the general set on it and on what it is compared with. */
export function ForgettingCheck({ ai, run }: { ai: MyAI; run: TrainRun }) {
  const { t } = useTranslation();
  const trained = (ai.versions ?? []).filter((v) => v.deploy_provider && v.deploy_model);
  const others = trained.filter((v) => !v.deploy_model?.includes(run.run));
  const [provider, setProvider] = useState<TargetProvider>((others.at(-1)?.deploy_provider as ProviderName) ?? "lmstudio");
  const [model, setModel] = useState(others.at(-1)?.deploy_model ?? "");
  // the engine in the app too, once it is downloaded and a trained file exists
  const providers = useTargetProviders();
  const listed = useTargetModels(provider).data;
  const models = Array.isArray(listed) ? listed : []; // (a provider that is not running answers with an error)
  const start = useForgettingCheck(ai.id);
  const [evalRunId, setEvalRunId] = useState<string | null>(null);
  const report = useForgettingReport(evalRunId).data;
  if (!run.exported) return null;
  return (
    <details className="w-full">
      <summary className="cursor-pointer text-mute">{t("train15.forget.title")}</summary>
      <div className="mt-1 grid gap-1.5">
        <span className="text-mute wrap-anywhere">{t("train15.forget.intro")}</span>
        <div className="flex flex-wrap items-center gap-2">
          {t("train15.forget.compareWith")}
          <Select value={provider} onChange={(e) => (setProvider(e.target.value as TargetProvider), setModel(""))}>
            {(providers.includes(provider) ? providers : [provider, ...providers]).map((p) => (
              <option key={p} value={p}>
                {t(`providers.${p}`)}
              </option>
            ))}
          </Select>
          <Select className="max-w-64" value={model} onChange={(e) => setModel(e.target.value)} aria-label={t("train15.forget.model")}>
            <option value="">{t("train15.forget.pick")}</option>
            {models.map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={!model || start.isPending} onClick={() => start.mutate({ run: run.run, provider, model }, { onSuccess: (r) => setEvalRunId(r.eval_run_id) })}>
            {t("train15.forget.start")}
          </Button>
        </div>
        {start.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, start.error)}</p>}
        {report && evalRunId && <ForgettingResult report={report} evalRunId={evalRunId} />}
      </div>
    </details>
  );
}

function ForgettingResult({ report, evalRunId }: { report: NonNullable<ReturnType<typeof useForgettingReport>["data"]>; evalRunId: string }) {
  const { t, i18n } = useTranslation();
  const action = useRunAction();
  const [before, after] = report.targets.map((x) => x.model);
  const tags = Object.keys(report.table).sort();
  return (
    <div className="grid gap-1" role="status">
      {report.status === "running" && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-mute">{t("train15.forget.running")}</span>
          <Button size="sm" variant="danger" disabled={action.isPending} onClick={() => action.mutate({ id: evalRunId, action: "cancel" })}>
            {t("train15.forget.stop")}
          </Button>
        </div>
      )}
      {report.status === "cancelled" && <span className="text-mute">{t("train15.forget.stopped")}</span>}
      {tags.length > 0 && (
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="text-mute">
              <th className="py-0.5 pe-2 font-normal">{t("train15.forget.category")}</th>
              <th className="py-0.5 pe-2 font-normal wrap-anywhere">{before}</th>
              <th className="py-0.5 font-normal wrap-anywhere">{after}</th>
            </tr>
          </thead>
          <tbody>
            {tags.map((tag) => {
              const dropped = report.drops.some((d) => d.tag === tag);
              const cell = (m?: string) => (m && report.table[tag][m] != null ? `${formatNumber(report.table[tag][m], i18n.language, 0)}%` : "–");
              return (
                <tr key={tag} className={dropped ? "text-rec" : undefined}>
                  <th scope="row" className="py-0.5 pe-2 font-normal">
                    {t(`train15.forget.tags.${tag}`, { defaultValue: tag })}
                  </th>
                  <td className="py-0.5 pe-2">{cell(before)}</td>
                  <td className="py-0.5">{cell(after)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {report.status === "done" &&
        (report.drops.length ? (
          <p className="text-rec wrap-anywhere">{t("train15.forget.dropped", { points: report.warn_points, tags: report.drops.map((d) => t(`train15.forget.tags.${d.tag}`, { defaultValue: d.tag })).join(", ") })}</p>
        ) : (
          <p className="text-ok">{t("train15.forget.ok", { points: report.warn_points })}</p>
        ))}
      <span className="text-xs text-mute wrap-anywhere">{t("train15.forget.note", { items: report.items })}</span>
    </div>
  );
}
