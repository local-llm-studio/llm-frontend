import { useState } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { type TargetProvider, useTargetModels, useTargetProviders } from "@/api/llama";
import { errorMessage, errorText } from "@/api/client";
import { useUi } from "@/stores/ui";
import {
  type Check,
  type CheckType,
  type EvalItem,
  type EvalResult,
  type Rating,
  type Target,
  exportRun,
  useDeleteEvalSet,
  useLockEvalSet,
  useEvalRun,
  useEvalRuns,
  useEvalSet,
  useEvalSets,
  useEvalSummary,
  useRateResult,
  useRunAction,
  useSaveEvalSet,
  useStartRun,
} from "@/api/evals";
import { saveFile } from "@/api/io";
import { BlindRating, BlindSession } from "@/components/evals/BlindRating";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";

const LANGS = ["", "lo", "th", "en"];
const CHECK_TYPES: CheckType[] = ["contains", "regex", "exact"];
const RATINGS: Rating[] = ["good", "ok", "bad"];
const blankItem = (): EvalItem => ({ prompt: "", reference: "", checks: [], language: "", tags: [] });

/** Evaluation suite: run a set of prompts against models one at a time and rate the answers. */
export function EvalPage() {
  const { t } = useTranslation();
  const sets = useEvalSets();
  // opened from elsewhere (My AI > Compare versions): that set and run, once
  const [focus] = useState(() => {
    const f = useUi.getState().evalFocus;
    if (f) useUi.setState({ evalFocus: null });
    return f;
  });
  const [picked, setPicked] = useState<string | null>(focus?.setId ?? null);
  const setId = picked ?? sets.data?.[0]?.id ?? null;
  const [editing, setEditing] = useState<"new" | "edit" | null>(null);
  const [runId, setRunId] = useState<string | null>(focus?.runId ?? null);
  // an open blind rating session hides the run's results (they name the models)
  const [blindId, setBlindId] = useState<string | null>(null);
  const current = (sets.data ?? []).find((s) => s.id === setId);
  const locking = useLockEvalSet();

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("evals.title")}</h2>
        <Select aria-label={t("evals.set")} value={setId ?? ""} onChange={(e) => (setPicked(e.target.value), setRunId(null), setEditing(null), setBlindId(null))}>
          {(sets.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {t("evals.setOption", { name: s.name, count: s.item_count })}
            </option>
          ))}
        </Select>
        <Button onClick={() => setEditing("new")}>{t("evals.newSet")}</Button>
        {current?.locked ? (
          <>
            <span className="rounded-md border border-line px-2 py-1 text-[12.5px]" title={t("evals16.lockedHint")}>
              {t("evals16.locked", { version: current.version ?? 1 })}
            </span>
            <Button
              disabled={locking.newVersion.isPending}
              onClick={() => locking.newVersion.mutate(current.id, { onSuccess: (s) => (setPicked(s.id), setEditing("edit")) })}
            >
              {t("evals16.newVersion")}
            </Button>
          </>
        ) : (
          <>
            <Button disabled={!setId} onClick={() => setEditing("edit")}>
              {t("evals.editSet")}
            </Button>
            <Button disabled={!setId || locking.lock.isPending} title={t("evals16.lockHint")} onClick={() => setId && locking.lock.mutate(setId)}>
              {t("evals16.lock")}
            </Button>
          </>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)] gap-4">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("evals.intro")}</p>
          {sets.isError && <p className="text-rec">{errorMessage(t, sets.error)}</p>}
          {editing && (
            <SetEditor
              key={editing === "new" ? "new" : setId}
              setId={editing === "edit" ? setId : null}
              onDone={(id) => {
                setEditing(null);
                if (id) setPicked(id);
              }}
            />
          )}
          {setId && !editing && blindId && <BlindSession sid={blindId} onClose={() => setBlindId(null)} />}
          {setId && !editing && !blindId && (
            <>
              <RunPanel setId={setId} onStarted={setRunId} />
              <RunsList setId={setId} selected={runId} onSelect={setRunId} />
              {runId && <Results runId={runId} onBlind={setBlindId} />}
              <Comparison setId={setId} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function SetEditor({ setId, onDone }: { setId: string | null; onDone: (id?: string) => void }) {
  const existing = useEvalSet(setId);
  if (setId && !existing.data) return null;
  return (
    <SetForm
      key={existing.data?.id ?? "new"}
      setId={setId}
      initialName={existing.data?.name ?? ""}
      initialItems={existing.data?.items ?? [blankItem()]}
      onDone={onDone}
    />
  );
}

function SetForm({
  setId,
  initialName,
  initialItems,
  onDone,
}: {
  setId: string | null;
  initialName: string;
  initialItems: EvalItem[];
  onDone: (id?: string) => void;
}) {
  const { t } = useTranslation();
  const save = useSaveEvalSet();
  const del = useDeleteEvalSet();
  const [name, setName] = useState(initialName);
  const [items, setItems] = useState<EvalItem[]>(initialItems);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const put = (i: number, patch: Partial<EvalItem>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const putCheck = (i: number, c: number, patch: Partial<Check>) =>
    put(i, { checks: items[i].checks.map((x, k) => (k === c ? { ...x, ...patch } : x)) });

  return (
    <Card className="grid gap-3 text-[12.5px]" role="region" aria-label={t(setId ? "evals.editSet" : "evals.newSet")}>
      <label className="grid gap-1">
        {t("evals.setName")}
        <Input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {items.map((it, i) => (
        <div key={i} className="grid gap-1.5 rounded-md border border-line p-2.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold">{t("evals.itemN", { n: i + 1 })}</span>
            <span className="flex-1" />
            <label className="flex items-center gap-1">
              {t("evals.language")}
              <Select value={it.language} onChange={(e) => put(i, { language: e.target.value })}>
                {LANGS.map((l) => (
                  <option key={l} value={l}>
                    {l ? t(`languages.${l}`) : "—"}
                  </option>
                ))}
              </Select>
            </label>
            <Button size="sm" variant="danger" onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))}>
              {t("evals.removeItem")}
            </Button>
          </div>
          <Textarea aria-label={t("evals.prompt")} placeholder={t("evals.prompt")} className="h-16 resize-y" value={it.prompt} onChange={(e) => put(i, { prompt: e.target.value })} />
          <Textarea
            aria-label={t("evals.reference")}
            placeholder={t("evals.referencePlaceholder")}
            className="h-12 resize-y"
            value={it.reference}
            onChange={(e) => put(i, { reference: e.target.value })}
          />
          {it.checks.map((c, k) => (
            <div key={k} className="flex gap-1.5">
              <Select aria-label={t("evals.checkType")} value={c.type} onChange={(e) => putCheck(i, k, { type: e.target.value as CheckType })}>
                {CHECK_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {t(`evals.checks.${ct}`)}
                  </option>
                ))}
              </Select>
              <Input aria-label={t("evals.checkValue")} value={c.value} maxLength={200} onChange={(e) => putCheck(i, k, { value: e.target.value })} />
              <Button size="sm" onClick={() => put(i, { checks: it.checks.filter((_, j) => j !== k) })}>
                ×
              </Button>
            </div>
          ))}
          <Button size="sm" className="justify-self-start" onClick={() => put(i, { checks: [...it.checks, { type: "contains", value: "" }] })}>
            {t("evals.addCheck")}
          </Button>
        </div>
      ))}
      <Button className="justify-self-start" onClick={() => setItems((xs) => [...xs, blankItem()])}>
        {t("evals.addItem")}
      </Button>
      {save.isError && <p role="alert" className="text-rec">{errorMessage(t, save.error)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!name.trim() || save.isPending}
          onClick={() =>
            save.mutate(
              { id: setId ?? undefined, name, items: items.filter((x) => x.prompt.trim()) },
              { onSuccess: (s) => onDone(s.id) },
            )
          }
        >
          {t("common.save")}
        </Button>
        <Button onClick={() => onDone()}>{t("common.cancel")}</Button>
        {setId &&
          (confirmDelete ? (
            <Button variant="danger" onClick={() => del.mutate(setId, { onSuccess: () => onDone() })}>
              {t("evals.deleteSetYes")}
            </Button>
          ) : (
            <Button variant="danger" onClick={() => setConfirmDelete(true)}>
              {t("evals.deleteSet")}
            </Button>
          ))}
      </div>
    </Card>
  );
}

/** One provider's models as a box of rows (the whole row ticks), filtered by the search. */
function ModelChecklist({ provider, picked, query, onToggle }: { provider: TargetProvider; picked: Target[]; query: string; onToggle: (t: Target) => void }) {
  const { t } = useTranslation();
  const models = useTargetModels(provider);
  const all = Array.isArray(models.data) ? models.data : [];
  const shown = all.filter((m) => !query || m.name.toLowerCase().includes(query));
  const chosen = picked.filter((p) => p.provider === provider).length;
  return (
    <fieldset className="grid min-w-0 content-start gap-1 rounded-xl border border-line bg-panel-2 p-2.5">
      <legend className="sr-only">{t(`providers.${provider}`)}</legend>
      <div aria-hidden className="flex items-center gap-2 px-1 pb-1">
        <span className="font-semibold">{t(`providers.${provider}`)}</span>
        <span className="text-xs text-mute">
          {chosen > 0 ? `${chosen} / ${all.length}` : all.length || ""}
        </span>
      </div>
      {models.isError && <span className="px-1 text-xs text-mute wrap-anywhere">{errorMessage(t, models.error)}</span>}
      {models.isSuccess && shown.length === 0 && <span className="px-1 text-xs text-mute">{t("evalPicker.none")}</span>}
      <div className="grid max-h-60 gap-0.5 overflow-y-auto">
        {shown.map((m) => {
          const on = picked.some((x) => x.provider === provider && x.model === m.name);
          return (
            <label key={m.name} className={cn("flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-acc-soft", on && "bg-acc-soft")}>
              <input type="checkbox" checked={on} onChange={() => onToggle({ provider, model: m.name })} />
              <span className="min-w-0 truncate font-mono text-[12.5px]" title={m.name}>
                {m.name}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The models to run: a search, the chosen ones as chips (✕ takes one out), then each provider's box. */
function ModelPicker({ providers, picked, onToggle, onClear }: { providers: TargetProvider[]; picked: Target[]; onToggle: (t: Target) => void; onClear: () => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  return (
    <div className="grid gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          className="max-w-72"
          aria-label={t("evalPicker.search")}
          placeholder={t("evalPicker.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <span className="text-mute">{t("evalPicker.chosen", { count: picked.length })}</span>
        {picked.length > 0 && (
          <Button size="sm" variant="ghost" onClick={onClear}>
            {t("evalPicker.clear")}
          </Button>
        )}
      </div>
      {picked.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {picked.map((x) => (
            <span key={`${x.provider}/${x.model}`} className="flex items-center gap-1 rounded-full border border-acc bg-acc-soft py-0.5 ps-2.5 pe-1 text-xs">
              <span className="max-w-56 truncate font-mono">{x.model}</span>
              <button type="button" className="rounded-full px-1 hover:text-rec" aria-label={t("evalPicker.remove", { model: x.model })} onClick={() => onToggle(x)}>
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="grid gap-3 min-[900px]:grid-cols-3">
        {providers.map((p) => (
          <ModelChecklist key={p} provider={p} picked={picked} query={query.trim().toLowerCase()} onToggle={onToggle} />
        ))}
      </div>
    </div>
  );
}

function RunPanel({ setId, onStarted }: { setId: string; onStarted: (id: string) => void }) {
  const { t } = useTranslation();
  const providers = useTargetProviders();
  const start = useStartRun();
  const [picked, setPicked] = useState<Target[]>([]);
  const [judge, setJudge] = useState("");
  const [pivot, setPivot] = useState<"" | "en" | "th">("");
  const toggle = (x: Target) =>
    setPicked((ps) => (ps.some((p) => p.provider === x.provider && p.model === x.model) ? ps.filter((p) => p.provider !== x.provider || p.model !== x.model) : [...ps, x]));
  const judgeTarget = judge ? (JSON.parse(judge) as Target) : null;

  return (
    <Card className="grid gap-3 text-[12.5px]">
      <CardTitle>{t("evals.run")}</CardTitle>
      <ModelPicker providers={providers} picked={picked} onToggle={toggle} onClear={() => setPicked([])} />
      <p className="text-mute">{t("evals.oneAtATime")}</p>
      <label className="grid max-w-md gap-1">
        {t("evals.judge")}
        <Select value={judge} onChange={(e) => setJudge(e.target.value)}>
          <option value="">{t("evals.noJudge")}</option>
          {picked.map((p) => (
            <option key={`${p.provider}/${p.model}`} value={JSON.stringify(p)}>
              {p.model}
            </option>
          ))}
        </Select>
        <span className="text-warn">{t("evals.judgeWarning")}</span>
      </label>
      <label className="grid max-w-md gap-1">
        {t("evals.pivot")}
        <Select value={pivot} onChange={(e) => setPivot(e.target.value as "" | "en" | "th")}>
          <option value="">{t("evals.pivotDirect")}</option>
          <option value="en">{t("pivot.via", { lang: t("languages.en") })}</option>
          <option value="th">{t("pivot.via", { lang: t("languages.th") })}</option>
        </Select>
        <span className="text-mute">{t("evals.pivotHint")}</span>
      </label>
      {start.isError && <p role="alert" className="text-rec">{errorMessage(t, start.error)}</p>}
      <Button
        variant="primary"
        className="justify-self-start"
        disabled={!picked.length || start.isPending}
        onClick={() =>
          start.mutate({ set_id: setId, targets: picked, judge: judgeTarget, pivot_lang: pivot }, { onSuccess: (r) => onStarted(r.id) })
        }
      >
        {t("evals.start", { count: picked.length })}
      </Button>
    </Card>
  );
}

function RunsList({ setId, selected, onSelect }: { setId: string; selected: string | null; onSelect: (id: string) => void }) {
  const { t, i18n } = useTranslation();
  const runs = useEvalRuns(setId);
  const action = useRunAction();
  if (!runs.data?.length) return null;
  return (
    <Card className="grid gap-1.5 text-[12.5px]">
      <CardTitle>{t("evals.runs")}</CardTitle>
      {runs.data.map((r) => (
        <div key={r.id} className={`flex flex-wrap items-center gap-2 rounded-md px-2 py-1 ${r.id === selected ? "bg-acc-soft" : ""}`}>
          <span>{formatDateTime(r.started_at, i18n.language)}</span>
          <Pill>{t(`evals.status.${r.status}`)}</Pill>
          {r.progress && (
            <span className="text-mute">
              {t("evals.progress", { done: r.progress.done, total: r.progress.total, model: r.progress.model ?? "" })}
            </span>
          )}
          <span className="min-w-0 flex-1 truncate text-mute">{r.models.map((m) => m.model).join(", ")}</span>
          <Button size="sm" onClick={() => onSelect(r.id)}>
            {t("evals.open")}
          </Button>
          {r.status === "running" ? (
            <Button size="sm" onClick={() => action.mutate({ id: r.id, action: "cancel" })}>
              {t("evals.cancel")}
            </Button>
          ) : (
            <>
              <Button size="sm" onClick={() => void exportRun(r.id).then(saveFile)}>
                {t("evals.export")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => action.mutate({ id: r.id, action: "delete" })}>
                {t("evals.deleteRun")}
              </Button>
            </>
          )}
        </div>
      ))}
    </Card>
  );
}

function Results({ runId, onBlind }: { runId: string; onBlind: (sid: string) => void }) {
  const { t } = useTranslation();
  const run = useEvalRun(runId);
  if (!run.data) return null;
  const blind = run.data.status === "done" && <BlindRating runId={runId} models={run.data.models.length} onOpen={onBlind} />;
  const byPrompt = new Map<string, EvalResult[]>();
  for (const r of run.data.results) byPrompt.set(r.prompt, [...(byPrompt.get(r.prompt) ?? []), r]);
  return (
    <>
      {blind}
      <Card className="grid gap-3 text-[12.5px]" role="region" aria-label={t("evals.results")}>
        <CardTitle>{t("evals.results")}</CardTitle>
        <p className="text-mute">{t("evals.ratingIsMain")}</p>
        {[...byPrompt.entries()].map(([prompt, results]) => (
          <div key={prompt} className="grid gap-1.5 border-t border-line pt-2">
            <p className="font-semibold whitespace-pre-wrap wrap-anywhere">{prompt}</p>
            <div className="grid gap-2 md:grid-cols-2">
              {results.map((r) => (
                <ResultCard key={r.id} r={r} />
              ))}
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}

function ResultCard({ r }: { r: EvalResult }) {
  const { t, i18n } = useTranslation();
  const rate = useRateResult();
  const [notes, setNotes] = useState(r.notes);
  const n = (v: number | null, d = 1) => (v == null ? "—" : formatNumber(v, i18n.language, d));
  return (
    <div className="grid gap-1 rounded-md border border-line p-2">
      <div className="flex flex-wrap items-center gap-2 text-mute">
        <span className="font-semibold text-ink wrap-anywhere">{r.model}</span>
        <span>{t("message.seconds", { value: n(r.latency_ms == null ? null : r.latency_ms / 1000) })}</span>
        <span>{t("message.tokensPerSec", { value: n(r.tokens_per_sec) })}</span>
      </div>
      {r.error_code ? (
        <p className="text-rec">{errorText(t, r.error_code, { model: r.model, provider: r.provider })}</p>
      ) : (
        <p className="max-h-48 overflow-auto whitespace-pre-wrap wrap-anywhere">{r.output}</p>
      )}
      <div className="flex flex-wrap gap-2 text-mute">
        {r.auto_score != null && <span title={t("evals.autoHint")}>{t("evals.auto", { value: Math.round(r.auto_score * 100) })}</span>}
        {r.judge_score != null && <span title={t("evals.judgeWarning")}>{t("evals.judgeScore", { value: r.judge_score })}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label={t("evals.yourRating")}>
        {RATINGS.map((x) => (
          <Button
            key={x}
            size="sm"
            variant={r.manual_rating === x ? "primary" : "default"}
            aria-pressed={r.manual_rating === x}
            onClick={() => rate.mutate({ id: r.id, manual_rating: r.manual_rating === x ? null : x, notes })}
          >
            {t(`evals.ratings.${x}`)}
          </Button>
        ))}
        <Input
          className="min-w-0 flex-1"
          aria-label={t("evals.notes")}
          placeholder={t("evals.notes")}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => notes !== r.notes && rate.mutate({ id: r.id, manual_rating: r.manual_rating, notes })}
        />
      </div>
    </div>
  );
}

function Comparison({ setId }: { setId: string }) {
  const { t, i18n } = useTranslation();
  const summary = useEvalSummary(setId);
  if (!summary.data?.length) return null;
  const n = (v: number | null, d = 1) => (v == null ? "—" : formatNumber(v, i18n.language, d));
  return (
    <Card className="text-[12.5px]">
      <CardTitle>{t("evals.compare")}</CardTitle>
      <div className="overflow-x-auto">
        <table className="w-full max-[899px]:min-w-[560px]">
          <thead className="text-mute">
            <tr>
              <th className="px-2 py-1 text-left">{t("evals.when")}</th>
              <th className="px-2 py-1 text-left">{t("stats.model")}</th>
              <th className="px-2 py-1 text-right">{t("evals.ratings.good")}</th>
              <th className="px-2 py-1 text-right">{t("evals.ratings.ok")}</th>
              <th className="px-2 py-1 text-right">{t("evals.ratings.bad")}</th>
              <th className="px-2 py-1 text-right">{t("evals.autoColumn")}</th>
              <th className="px-2 py-1 text-right">{t("evals.judgeColumn")}</th>
              <th className="px-2 py-1 text-right">{t("stats.duration")}</th>
              <th className="px-2 py-1 text-right">{t("stats.tokensPerSec")}</th>
            </tr>
          </thead>
          <tbody>
            {summary.data.map((s) => (
              <tr key={`${s.run_id}/${s.model}`} className="border-t border-line">
                <td className="px-2 py-1">{formatDateTime(s.started_at, i18n.language)}</td>
                <td className="px-2 py-1 wrap-anywhere">{s.model}</td>
                <td className="px-2 py-1 text-right">{s.good}</td>
                <td className="px-2 py-1 text-right">{s.ok}</td>
                <td className="px-2 py-1 text-right">{s.bad}</td>
                <td className="px-2 py-1 text-right">{s.avg_auto == null ? "—" : `${Math.round(s.avg_auto * 100)}%`}</td>
                <td className="px-2 py-1 text-right">{n(s.avg_judge)}</td>
                <td className="px-2 py-1 text-right">
                  {s.avg_latency_ms == null ? "—" : t("message.seconds", { value: n(s.avg_latency_ms / 1000) })}
                </td>
                <td className="px-2 py-1 text-right">{n(s.avg_tokens_per_sec)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
