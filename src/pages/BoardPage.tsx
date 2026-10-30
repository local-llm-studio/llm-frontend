// Training board: choose any runs of any AI and see their training numbers side by side, like
// TensorBoard's scalars (smoothing, step / epoch / time axis), with a table and a download. The
// run being trained updates live.
import { ChevronDown, ChevronRight, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { type BoardRun, type RunAnswers, runKey, useBoardRuns, useRunAnswers, useRunHistories } from "@/api/board";
import type { LossPoint } from "@/api/myai";
import { type ChartSeries, MultiChart } from "@/components/board/MultiChart";
import { RunTable } from "@/components/board/RunTable";
import { JobLog } from "@/components/myai/JobLog";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { BOARD_GROUPS, type BoardAxis, type BoardChart, historyCsv, metricFormat, runColor, series } from "@/lib/board";
import { formatNumber } from "@/lib/format";
import { useUi } from "@/stores/ui";

const FOLDED_KEY = "boardFolded"; // the chart groups the user folded

function readFolded(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FOLDED_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return []; // no storage (private window): all open
  }
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

export function BoardPage() {
  const { t, i18n } = useTranslation();
  const runs = useBoardRuns();
  const preset = useUi((s) => s.boardRuns);
  const [picked, setPicked] = useState<string[] | null>(null);
  const [query, setQuery] = useState("");
  const [ai, setAi] = useState("");
  const [only, setOnly] = useState<"" | "finished" | "failed" | "compared" | "memorized">("");
  const [smoothing, setSmoothing] = useState(0.6);
  const [axis, setAxis] = useState<BoardAxis>("step");

  const all = useMemo(() => runs.data ?? [], [runs.data]);
  // the runs chosen: as the user left them, else what "Open in board" asked for, else the newest
  const chosen = picked ?? preset ?? (all[0] ? [runKey(all[0])] : []);
  const byKey = new Map(all.map((r) => [runKey(r), r]));
  const selected = chosen.filter((k) => byKey.has(k));
  const histories = useRunHistories(selected);
  const answers = useRunAnswers(selected);
  const ais = [...new Map(all.map((r) => [r.ai_id, r.ai_name])).entries()];
  const kept = (r: BoardRun) =>
    only === "" ||
    (only === "finished" && r.status === "finished") ||
    (only === "failed" && (r.status === "failed" || r.status === "stopped" || r.status === "empty")) ||
    (only === "compared" && !!r.compare_group) ||
    (only === "memorized" && !!r.memorized);
  const visible = all.filter(
    (r) => (!ai || r.ai_id === ai) && kept(r) && (!query || `${r.ai_name} ${r.run} ${r.base_model ?? ""}`.toLowerCase().includes(query.toLowerCase())),
  );
  const toggle = (k: string) => setPicked(selected.includes(k) ? selected.filter((x) => x !== k) : [...selected, k]);
  const color = (k: string) => runColor(chosen.indexOf(k));
  const name = (r: BoardRun) => `${r.ai_name} · ${r.run}`;

  const loaded = selected.map((k, i) => ({ key: k, run: byKey.get(k) as BoardRun, history: (histories[i]?.data?.history ?? []) as LossPoint[], live: !!histories[i]?.data?.live, log: histories[i]?.data?.log ?? [] }));
  const xLabel = (v: number) =>
    axis === "step"
      ? t("board.atStep", { step: formatNumber(v, i18n.language, 0) })
      : axis === "epoch"
        ? t("board.atEpoch", { epoch: formatNumber(v, i18n.language, 2) })
        : t("board.atMinute", { minutes: formatNumber(v, i18n.language, 1) });
  const seriesOf = (chart: BoardChart): ChartSeries[] =>
    chart === "both"
      ? loaded.flatMap((l) => [
          { key: `${l.key}/train`, name: `${name(l.run)} · ${t("board.train")}`, color: color(l.key), points: series(l.history, "loss", axis) },
          { key: `${l.key}/val`, name: `${name(l.run)} · ${t("board.val")}`, color: color(l.key), points: series(l.history, "eval_loss", axis), dashed: true },
        ])
      : loaded.map((l) => ({ key: l.key, name: name(l.run), color: color(l.key), points: series(l.history, chart, axis) }));
  const groups = BOARD_GROUPS.map((g) => ({
    id: g.id,
    charts: g.charts.map((c) => ({ chart: c, series: seriesOf(c) })).filter((c) => c.series.some((s) => s.points.length > 0)),
  })).filter((g) => g.charts.length > 0);
  const [folded, setFolded] = useState<string[]>(readFolded);
  const fold = (id: string) => {
    const next = folded.includes(id) ? folded.filter((x) => x !== id) : [...folded, id];
    setFolded(next);
    try {
      localStorage.setItem(FOLDED_KEY, JSON.stringify(next));
    } catch {
      // not kept: open again next time
    }
  };

  // the checkpoint each run's model came from (lowest validation loss), on the step axis only
  const bestMarks =
    axis === "step"
      ? loaded.flatMap((l) =>
          l.run.best?.eval_loss != null
            ? [{ x: l.run.best.step, y: l.run.best.eval_loss, color: color(l.key), label: t("board.bestCheckpoint", { step: l.run.best.step }) }]
            : [],
        )
      : undefined;

  const exportCsv = () => download("training-board.csv", historyCsv(loaded.map((l) => ({ name: name(l.run), history: l.history }))), "text/csv");
  const exportJson = () =>
    download("training-board.json", JSON.stringify(loaded.map((l) => ({ ...l.run, history: l.history })), null, 2), "application/json");

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("nav.board")}</h2>
        <Button size="sm" disabled={!selected.length} onClick={exportCsv}>
          <Download aria-hidden className="size-4" />
          CSV
        </Button>
        <Button size="sm" disabled={!selected.length} onClick={exportJson}>
          <Download aria-hidden className="size-4" />
          JSON
        </Button>
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start overflow-auto min-[900px]:grid-cols-[280px_minmax(0,1fr)] min-[900px]:content-stretch min-[900px]:overflow-hidden">
        <aside aria-label={t("board.runs")} className="grid content-start gap-2 border-b border-line p-3 text-[12.5px] min-[900px]:overflow-auto min-[900px]:border-r min-[900px]:border-b-0">
          <span className="font-semibold">{t("board.runs")}</span>
          <Input type="search" aria-label={t("board.search")} placeholder={t("board.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
          <Select aria-label={t("board.ai")} value={ai} onChange={(e) => setAi(e.target.value)}>
            <option value="">{t("board.allAis")}</option>
            {ais.map(([id, n]) => (
              <option key={id} value={id}>
                {n}
              </option>
            ))}
          </Select>
          <Select aria-label={t("board.only")} value={only} onChange={(e) => setOnly(e.target.value as typeof only)}>
            {(["", "finished", "failed", "compared", "memorized"] as const).map((f) => (
              <option key={f} value={f}>
                {t(`board.onlies.${f || "all"}`)}
              </option>
            ))}
          </Select>
          <div className="flex gap-2">
            <Button size="sm" onClick={() => setPicked([...new Set([...selected, ...visible.map(runKey)])])}>
              {t("board.all")}
            </Button>
            <Button size="sm" onClick={() => setPicked([])}>
              {t("board.none")}
            </Button>
          </div>
          {runs.isSuccess && all.length === 0 && <p className="text-mute wrap-anywhere">{t("board.empty")}</p>}
          <ul className="grid gap-0.5">
            {visible.map((r) => {
              const k = runKey(r);
              const on = selected.includes(k);
              return (
                <li key={k}>
                  <label className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-acc-soft">
                    <input type="checkbox" checked={on} onChange={() => toggle(k)} />
                    <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: on ? color(k) : "var(--line)" }} />
                    <span className="min-w-0 flex-1 wrap-anywhere">
                      <span className="font-semibold">{r.ai_name}</span> · {r.run}
                    </span>
                    <span className="text-[11px] text-mute">{t(`myai.runStatus.${r.status}`)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </aside>
        <div className="grid min-h-0 content-start gap-3 p-3 text-[12.5px] min-[900px]:overflow-auto">
          <div className="flex flex-wrap items-end gap-4 rounded-lg border border-line bg-panel p-2.5">
            <label className="grid gap-1">
              <span>
                {t("board.smoothing")} <span className="tabular-nums text-mute">{formatNumber(smoothing, i18n.language, 2)}</span>
              </span>
              <input type="range" min={0} max={0.99} step={0.01} value={smoothing} onChange={(e) => setSmoothing(Number(e.target.value))} className="w-48 accent-[var(--acc)]" />
            </label>
            <label className="grid gap-1">
              <span>{t("board.axis")}</span>
              <Select value={axis} onChange={(e) => setAxis(e.target.value as BoardAxis)}>
                {(["step", "epoch", "time"] as const).map((a) => (
                  <option key={a} value={a}>
                    {t(`board.axes.${a}`)}
                  </option>
                ))}
              </Select>
            </label>
            {loaded.some((l) => l.live) && <Pill tone="ok">{t("board.live")}</Pill>}
          </div>
          {selected.length === 0 ? (
            <p className="text-mute wrap-anywhere">{t("board.pick")}</p>
          ) : (
            <>
              {groups.map((g) => {
                const open = !folded.includes(g.id);
                return (
                  <section key={g.id} className="grid gap-2" aria-label={t(`board.groups.${g.id}`)}>
                    <button type="button" aria-expanded={open} onClick={() => fold(g.id)} className="flex items-center gap-1.5 justify-self-start border-b border-line pb-1 text-[13px] font-semibold">
                      {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
                      {t(`board.groups.${g.id}`)}
                      <span className="rounded bg-acc-soft px-1.5 text-[11px] font-normal tabular-nums">{g.charts.length}</span>
                    </button>
                    {open && (
                      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 min-[1200px]:grid-cols-2">
                        {g.charts.map((c) => (
                          <MultiChart
                            key={c.chart}
                            title={t(`board.metrics.${c.chart}`)}
                            series={c.series}
                            smoothing={smoothing}
                            xLabel={xLabel}
                            format={metricFormat(c.chart === "both" ? "loss" : c.chart, i18n.language)}
                            marks={c.chart === "eval_loss" || c.chart === "both" ? bestMarks : undefined}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                );
              })}
              {groups.length === 0 && <p className="text-mute wrap-anywhere">{t("board.noData")}</p>}
              {loaded.some((l) => l.log.length > 0) && (
                // each chosen run's log (the last lines its training scripts wrote), folding like the charts
                <section className="grid gap-2" aria-label={t("board.groups.log")}>
                  <button type="button" aria-expanded={!folded.includes("log")} onClick={() => fold("log")} className="flex items-center gap-1.5 justify-self-start border-b border-line pb-1 text-[13px] font-semibold">
                    {folded.includes("log") ? <ChevronRight aria-hidden className="size-4" /> : <ChevronDown aria-hidden className="size-4" />}
                    {t("board.groups.log")}
                    <span className="rounded bg-acc-soft px-1.5 text-[11px] font-normal tabular-nums">{loaded.filter((l) => l.log.length > 0).length}</span>
                  </button>
                  {!folded.includes("log") &&
                    loaded
                      .filter((l) => l.log.length > 0)
                      .map((l) => (
                        <div key={l.key} className="rounded-lg border border-line bg-panel p-2.5">
                          <JobLog lines={l.log} open={loaded.length === 1} title={name(l.run)} />
                        </div>
                      ))}
                </section>
              )}
              <AnswersGroup
                runs={loaded.map((l, i) => ({ key: l.key, name: name(l.run), color: color(l.key), answers: answers[i]?.data ?? null }))}
                open={!folded.includes("answers")}
                onFold={() => fold("answers")}
              />
              <RunTable rows={loaded.map((l) => ({ ...l, color: color(l.key) }))} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** What the chosen runs answered, side by side: their quick tests (each answer with its
 * problems) and, when they were asked at every checkpoint, their newest checkpoint's answers. */
function AnswersGroup({
  runs,
  open,
  onFold,
}: {
  runs: { key: string; name: string; color: string; answers: RunAnswers | null }[];
  open: boolean;
  onFold: () => void;
}) {
  const { t } = useTranslation();
  const tested = runs.filter((r) => r.answers?.quick?.length);
  const sampled = runs.filter((r) => r.answers?.samples?.answers.length);
  if (!tested.length && !sampled.length) return null;
  const questions = [...new Set(tested.flatMap((r) => r.answers!.quick!.map((a) => a.question)))];
  const prompts = [...new Set(sampled.flatMap((r) => r.answers!.samples!.answers.map((a) => a.prompt)))];
  const head = (list: typeof runs, label: (r: (typeof runs)[number]) => string) => (
    <thead className="text-mute">
      <tr>
        <th className="px-2 py-1 font-normal">{t("samples.question")}</th>
        {list.map((r) => (
          <th key={r.key} className="px-2 py-1 font-normal">
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="inline-block size-2.5 shrink-0 rounded-full" style={{ background: r.color }} />
              {label(r)}
            </span>
          </th>
        ))}
      </tr>
    </thead>
  );
  return (
    <section className="grid gap-2" aria-label={t("board.groups.answers")}>
      <button type="button" aria-expanded={open} onClick={onFold} className="flex items-center gap-1.5 justify-self-start border-b border-line pb-1 text-[13px] font-semibold">
        {open ? <ChevronDown aria-hidden className="size-4" /> : <ChevronRight aria-hidden className="size-4" />}
        {t("board.groups.answers")}
        <span className="rounded bg-acc-soft px-1.5 text-[11px] font-normal tabular-nums">{new Set([...tested, ...sampled].map((r) => r.key)).size}</span>
      </button>
      {open && tested.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[600px] text-left text-[12px]" aria-label={t("board.quickAnswers")}>
            {head(tested, (r) => r.name)}
            <tbody>
              {questions.map((q) => (
                <tr key={q} className="border-t border-line align-top">
                  <td className="px-2 py-1 font-semibold wrap-anywhere">{q}</td>
                  {tested.map((r) => {
                    const a = r.answers!.quick!.find((x) => x.question === q);
                    return (
                      <td key={r.key} className="px-2 py-1 wrap-anywhere">
                        <span className="line-clamp-4">{a?.answer || "–"}</span>
                        <span className="mt-0.5 flex flex-wrap gap-1">
                          {(a?.problems ?? []).map((p) => (
                            <Pill key={p} tone="warn">
                              {t(`quickTest.problem.${p}`)}
                            </Pill>
                          ))}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && sampled.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-line bg-panel">
          <table className="w-full min-w-[600px] text-left text-[12px]" aria-label={t("board.sampleAnswers")}>
            {head(sampled, (r) => t("board.sampleOf", { name: r.name, step: r.answers!.samples!.step }))}
            <tbody>
              {prompts.map((p) => (
                <tr key={p} className="border-t border-line align-top">
                  <td className="px-2 py-1 font-semibold wrap-anywhere">{p}</td>
                  {sampled.map((r) => (
                    <td key={r.key} className="px-2 py-1 wrap-anywhere">
                      <span className="line-clamp-4">{r.answers!.samples!.answers.find((x) => x.prompt === p)?.answer || "–"}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
