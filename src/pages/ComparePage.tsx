import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useBranch, useModels, useProviders } from "@/api/chats";
import { type TargetProvider, useTargetModels, useTargetProviders } from "@/api/llama";
import { api, errorMessage, errorText } from "@/api/client";
import {
  type CompareRun,
  type CompareTarget,
  answersByTarget,
  createCompare,
  deleteCompare,
  getCompare,
  useCompareRuns,
} from "@/api/compare";
import { useAddRecord, useMyAIs } from "@/api/myai";
import { useRateMessage } from "@/api/review";
import { postStream } from "@/api/stream";
import { useSystem } from "@/api/system";
import type { Message, ModelInfo, ProviderName } from "@/api/types";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Markdown } from "@/components/chat/Markdown";
import { ThinkingBlock } from "@/components/chat/ThinkingBlock";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";
import { formatGB, formatListDate, formatNumber } from "@/lib/format";
import { useUi } from "@/stores/ui";

const MAX_TARGETS = 3;

/** Total size of the chosen models, when every size is known. */
export function totalSize(targets: CompareTarget[], models: Partial<Record<TargetProvider, ModelInfo[]>>): number | null {
  let sum = 0;
  for (const t of targets) {
    const size = models[t.provider]?.find((m) => m.name === t.model)?.size_bytes;
    if (size == null) return null;
    sum += size;
  }
  return sum;
}

/** One prompt, answered by 2-3 models one after another, shown side by side. */
export function ComparePage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const [prompt, setPrompt] = useState("");
  const [system, setSystem] = useState("");
  // null until the user picks: two empty slots on the first provider that answers.
  const [picked, setTargets] = useState<CompareTarget[] | null>(null);
  const [run, setRun] = useState<CompareRun | null>(null);
  const [answers, setAnswers] = useState<(Message | null)[]>([]);
  const [errors, setErrors] = useState<(string | null)[]>([]);
  const [running, setRunning] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const controller = useRef<AbortController | null>(null);
  const stopped = useRef(false);

  const providers = useProviders().data;
  const first: ProviderName = providers?.find((p) => p.reachable)?.name ?? "ollama";
  const targets = picked ?? [
    { provider: first, model: "" },
    { provider: first, model: "" },
  ];

  const ollama = useModels("ollama").data;
  const lmstudio = useModels("lmstudio").data;
  const llamacpp = useTargetModels("llamacpp").data;
  const gpu = useSystem().data?.gpu;
  const size = totalSize(targets, { ollama, lmstudio, llamacpp });
  const vramTotal = gpu?.status === "ok" ? gpu.vram_total_bytes : null;

  const setAnswer = (i: number, m: Message | null) => setAnswers((prev) => prev.map((a, j) => (j === i ? m : a)));
  const setTargetError = (i: number, e: string | null) => setErrors((prev) => prev.map((x, j) => (j === i ? e : x)));

  const runOne = async (r: CompareRun, i: number) => {
    const ctrl = new AbortController();
    controller.current = ctrl;
    setRunning(i);
    try {
      await postStream(
        `/api/compare/${r.id}/run`,
        { index: i },
        {
          onStart: (d) => setAnswer(i, d.assistant_message),
          onDelta: (text) => setAnswers((prev) => prev.map((a, j) => (j === i && a ? { ...a, content: a.content + text } : a))),
          onThinking: (text) =>
            setAnswers((prev) => prev.map((a, j) => (j === i && a ? { ...a, reasoning: (a.reasoning ?? "") + text } : a))),
          // the saved fields at once (status, measured thinking time); the run is reloaded at the end
          onDone: (result) => setAnswers((prev) => prev.map((a, j) => (j === i && a ? { ...a, ...result } : a))),
          onError: (code, params) => setTargetError(i, errorText(t, code, params)),
        },
        ctrl.signal,
      );
    } catch (e) {
      setTargetError(i, errorMessage(t, e));
    }
  };

  const start = async () => {
    setError(null);
    stopped.current = false;
    let r: CompareRun;
    try {
      r = await createCompare(prompt.trim(), system, targets);
    } catch (e) {
      setError(errorMessage(t, e));
      return;
    }
    setRun(r);
    setAnswers(r.targets.map(() => null));
    setErrors(r.targets.map(() => null));
    for (let i = 0; i < r.targets.length && !stopped.current; i++) await runOne(r, i);
    setRunning(null);
    controller.current = null;
    await refresh(r.id);
    void qc.invalidateQueries({ queryKey: ["compare"] });
  };

  const refresh = async (id: string) => {
    const saved = await getCompare(id);
    setRun(saved);
    setAnswers(answersByTarget(saved));
  };

  const stop = async () => {
    stopped.current = true;
    const live = running != null ? answers[running] : null;
    if (live) await api(`/api/messages/${live.id}/stop`, { method: "POST" }).catch(() => {});
    controller.current?.abort();
  };

  const open = async (id: string) => {
    try {
      const saved = await getCompare(id);
      setRun(saved);
      setAnswers(answersByTarget(saved));
      setErrors(saved.targets.map(() => null));
      setPrompt(saved.prompt);
      setSystem(saved.system_prompt);
      setTargets(saved.targets);
    } catch (e) {
      setError(errorMessage(t, e));
    }
  };

  const busy = running != null;
  const ready = prompt.trim() && targets.every((x) => x.model) && !busy;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("compare.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1400px] grid-cols-[minmax(0,1fr)] content-start gap-4">
          <Card className="grid gap-2.5">
            <Textarea
              className="min-h-[70px] resize-y"
              aria-label={t("compare.prompt")}
              placeholder={t("compare.promptPlaceholder")}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <details>
              <summary className="cursor-pointer text-[12.5px] text-mute">{t("panel.systemPrompt")}</summary>
              <Textarea className="mt-1.5 min-h-[50px] resize-y" aria-label={t("panel.systemPrompt")} value={system} onChange={(e) => setSystem(e.target.value)} />
            </details>
            <div className="flex flex-wrap items-center gap-2">
              {targets.map((target, i) => (
                <TargetPicker
                  key={i}
                  index={i}
                  target={target}
                  onChange={(next) => setTargets(targets.map((x, j) => (j === i ? next : x)))}
                  onRemove={targets.length > 2 ? () => setTargets(targets.filter((_, j) => j !== i)) : undefined}
                />
              ))}
              {targets.length < MAX_TARGETS && (
                <Button size="sm" onClick={() => setTargets([...targets, { provider: targets[0].provider, model: "" }])}>
                  {t("compare.addModel")}
                </Button>
              )}
              <span className="flex-1" />
              {busy ? (
                <Button onClick={() => void stop()}>{t("message.stop")}</Button>
              ) : (
                <Button variant="primary" disabled={!ready} onClick={() => void start()}>
                  {t("compare.run")}
                </Button>
              )}
            </div>
            <p className="text-[12.5px] text-mute">{t("compare.oneAtATime")}</p>
            {size != null && vramTotal != null && size > vramTotal && (
              <ErrorBanner tone="info">
                {t("compare.vramWarning", {
                  size: formatGB(size, i18n.language),
                  vram: formatGB(vramTotal, i18n.language),
                })}
              </ErrorBanner>
            )}
            {error && <ErrorBanner>{error}</ErrorBanner>}
          </Card>

          {run && (
            <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-3">
              {run.targets.map((target, i) => (
                <AnswerCard
                  key={i}
                  question={run.prompt}
                  target={target}
                  answer={answers[i] ?? null}
                  error={errors[i] ?? null}
                  waiting={busy && (running ?? 0) < i}
                  onRated={(m) => setAnswer(i, m)}
                />
              ))}
            </div>
          )}

          <RecentRuns currentId={run?.id} onOpen={(id) => void open(id)} onDeleted={(id) => run?.id === id && setRun(null)} />
        </div>
      </div>
    </section>
  );
}

function TargetPicker({
  index,
  target,
  onChange,
  onRemove,
}: {
  index: number;
  target: CompareTarget;
  onChange: (t: CompareTarget) => void;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const providers = useTargetProviders();
  const models = useTargetModels(target.provider);
  const label = t("compare.model", { n: index + 1 });
  return (
    <span className="flex items-center gap-1" role="group" aria-label={label}>
      <Select
        aria-label={`${label}: ${t("panel.provider")}`}
        value={target.provider}
        onChange={(e) => onChange({ provider: e.target.value as TargetProvider, model: "" })}
      >
        {providers.map((p) => (
          <option key={p} value={p}>
            {t(`providers.${p}`)}
          </option>
        ))}
      </Select>
      <Select
        className="max-w-56"
        aria-label={`${label}: ${t("panel.model")}`}
        value={target.model}
        onChange={(e) => onChange({ ...target, model: e.target.value })}
      >
        <option value="">{t("compare.chooseModel")}</option>
        {(models.data ?? []).map((m) => (
          <option key={m.name} value={m.name}>
            {m.name}
          </option>
        ))}
      </Select>
      {onRemove && (
        <Button size="sm" variant="ghost" aria-label={t("compare.removeModel", { n: index + 1 })} onClick={onRemove}>
          ×
        </Button>
      )}
    </span>
  );
}

function AnswerCard({
  question,
  target,
  answer,
  error,
  waiting,
  onRated,
}: {
  question: string;
  target: CompareTarget;
  answer: Message | null;
  error: string | null;
  waiting: boolean;
  onRated: (m: Message) => void;
}) {
  const { t, i18n } = useTranslation();
  const rate = useRateMessage();
  const branch = useBranch();
  const streaming = answer?.status === "streaming";
  const rateAs = (value: -1 | 1) =>
    answer && rate.mutate({ id: answer.id, rating: answer.rating === value ? null : value }, { onSuccess: onRated });

  return (
    <Card className="grid min-w-0 gap-2" aria-busy={streaming || undefined}>
      <CardTitle className="mb-0 flex flex-wrap items-center gap-2">
        <span className="wrap-anywhere text-ink">{target.model}</span>
        <span className="font-normal">{t(`providers.${target.provider}`)}</span>
      </CardTitle>
      {waiting && !answer && <Pill>{t("compare.waiting")}</Pill>}
      {streaming && <Pill tone="warn">{t("message.streaming")}</Pill>}
      {!!answer?.reasoning && (
        <ThinkingBlock text={answer.reasoning} ms={answer.reasoning_ms} live={streaming && !answer.content} />
      )}
      {answer?.content &&
        (streaming ? <div className="whitespace-pre-wrap wrap-anywhere">{answer.content}</div> : <Markdown text={answer.content} />)}
      {answer?.status === "error" && answer.error_code && (
        <ErrorBanner>{errorText(t, answer.error_code, { provider: target.provider, model: target.model })}</ErrorBanner>
      )}
      {error && !answer?.error_code && <ErrorBanner>{error}</ErrorBanner>}
      {answer && !streaming && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-mute">
          {answer.duration_ms != null && (
            <span>{t("message.seconds", { value: formatNumber(answer.duration_ms / 1000, i18n.language) })}</span>
          )}
          {answer.tokens_per_sec != null && (
            <span>{t("message.tokensPerSec", { value: formatNumber(answer.tokens_per_sec, i18n.language) })}</span>
          )}
          {answer.status === "stopped" && <Pill>{t("message.stopped")}</Pill>}
          <span className="flex-1" />
          {answer.content && (
            <>
              <Button size="sm" aria-pressed={answer.rating === 1} aria-label={t("review.good")} variant={answer.rating === 1 ? "primary" : "default"} onClick={() => rateAs(1)}>
                <span aria-hidden>👍</span>
              </Button>
              <Button size="sm" aria-pressed={answer.rating === -1} aria-label={t("review.bad")} variant={answer.rating === -1 ? "primary" : "default"} onClick={() => rateAs(-1)}>
                <span aria-hidden>👎</span>
              </Button>
              <Button
                size="sm"
                disabled={branch.isPending}
                onClick={() => branch.mutate(answer.id, { onSuccess: (c) => useUi.getState().selectChat(c.id) })}
              >
                {t("compare.continue")}
              </Button>
            </>
          )}
        </div>
      )}
      {answer?.content && !streaming && <AddToTraining question={question} answer={answer.content} model={target.model} />}
      {branch.isError && <ErrorBanner>{errorMessage(t, branch.error)}</ErrorBanner>}
    </Card>
  );
}

function RecentRuns({
  currentId,
  onOpen,
  onDeleted,
}: {
  currentId?: string;
  onOpen: (id: string) => void;
  onDeleted: (id: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const runs = useCompareRuns();
  const qc = useQueryClient();
  if (!runs.data?.length) return null;
  const remove = async (id: string) => {
    await deleteCompare(id).catch(() => {});
    onDeleted(id);
    void qc.invalidateQueries({ queryKey: ["compare"] });
  };
  return (
    <Card className="grid gap-1">
      <CardTitle>{t("compare.recent")}</CardTitle>
      {runs.data.map((r) => (
        <div key={r.id} className="flex items-center gap-2 border-t border-line py-1.5 first-of-type:border-t-0">
          <button
            type="button"
            aria-current={r.id === currentId || undefined}
            className="min-w-0 flex-1 truncate text-left hover:text-acc aria-[current]:font-semibold"
            onClick={() => onOpen(r.id)}
          >
            {r.title}
            <span className="ml-2 text-xs text-mute">{r.targets.map((x) => x.model).join(" · ")}</span>
          </button>
          <span className="text-xs text-mute">{formatListDate(r.created_at, i18n.language)}</span>
          <Button size="sm" variant="danger" aria-label={t("compare.deleteRun", { title: r.title })} onClick={() => void remove(r.id)}>
            ×
          </Button>
        </div>
      ))}
    </Card>
  );
}

/** Keep this question and answer (edited if needed) as training data for one of your AIs. The
 * answer is marked as written by this model, so its license can be checked before training. */
function AddToTraining({ question, answer, model }: { question: string; answer: string; model: string }) {
  const { t } = useTranslation();
  const ais = useMyAIs();
  const add = useAddRecord();
  const [open, setOpen] = useState(false);
  const [aiId, setAiId] = useState("");
  const [text, setText] = useState(answer);
  const items = (ais.data?.items ?? []).filter((a) => a.status !== "archived");
  const target = aiId || items[0]?.id || "";
  if (!open)
    return (
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Button size="sm" onClick={() => (setText(answer), setOpen(true))}>
          {t("compare.toTraining")}
        </Button>
        {add.isSuccess && <span className="text-ok">{t("compare.toTrainingDone")}</span>}
      </div>
    );
  return (
    <div className="grid gap-1.5 text-[12.5px]" role="group" aria-label={t("compare.toTraining")}>
      {items.length === 0 ? (
        <span className="text-mute">{t("myai.noneYet")}</span>
      ) : (
        <>
          <label className="grid gap-1">
            {t("compare.toTrainingAi")}
            <Select value={target} onChange={(e) => setAiId(e.target.value)}>
              {items.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </label>
          <label className="grid gap-1">
            {t("compare.toTrainingAnswer")}
            <Textarea className="h-28 resize-y" value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <span className="text-mute wrap-anywhere">{t("compare.toTrainingHint", { model })}</span>
        </>
      )}
      {add.isError && <ErrorBanner>{errorMessage(t, add.error)}</ErrorBanner>}
      <div className="flex gap-1.5">
        <Button
          size="sm"
          variant="primary"
          disabled={!target || !text.trim() || add.isPending}
          onClick={() =>
            add.mutate(
              { id: target, messages: [{ role: "user", content: question }, { role: "assistant", content: text }], source_kind: "compare", source_model: model },
              { onSuccess: () => setOpen(false) },
            )
          }
        >
          {t("common.save")}
        </Button>
        <Button size="sm" onClick={() => setOpen(false)}>
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}
