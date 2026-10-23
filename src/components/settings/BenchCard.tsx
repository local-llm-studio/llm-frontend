import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type BenchRun, useBench, useCancelBench, useDeleteBench, useStartBench } from "@/api/agent";
import { useModels } from "@/api/chats";
import { errorMessage, errorText } from "@/api/client";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";

/** Settings › Agent: the readiness test (Phase 10 item 70). Runs one model through fixed file
 * tasks in a sandbox and shows its score; a model that passes enough of them is "ready". */
export function BenchCard() {
  const { t, i18n } = useTranslation();
  const bench = useBench();
  const start = useStartBench();
  const cancel = useCancelBench();
  const [provider, setProvider] = useState<ProviderName>("lmstudio");
  const models = useModels(provider);
  const [model, setModel] = useState("");
  const progress = bench.data?.progress;
  const ratio = bench.data?.ready_ratio ?? 0.8;
  const total = bench.data?.tasks.length ?? 0;

  return (
    <Card className="grid gap-2.5">
      <CardTitle>{t("bench.title")}</CardTitle>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("bench.intro", { count: total, percent: Math.round(ratio * 100) })}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-[12.5px]">
          {t("bench.provider")}
          <Select value={provider} onChange={(e) => (setProvider(e.target.value as ProviderName), setModel(""))}>
            <option value="lmstudio">{t("providers.lmstudio")}</option>
            <option value="ollama">{t("providers.ollama")}</option>
          </Select>
        </label>
        <label className="grid min-w-48 flex-1 gap-1 text-[12.5px]">
          {t("bench.model")}
          <Select value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="">{t("bench.pickModel")}</option>
            {(Array.isArray(models.data) ? models.data : []).map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </Select>
        </label>
        {progress ? (
          <Button onClick={() => cancel.mutate()} disabled={cancel.isPending}>
            {t("bench.cancel")}
          </Button>
        ) : (
          <Button variant="primary" disabled={!model || start.isPending} onClick={() => start.mutate({ provider, model })}>
            {t("bench.run")}
          </Button>
        )}
      </div>
      {progress && (
        <div role="status" className="grid gap-1">
          <progress className="w-full" max={progress.total} value={progress.done} aria-label={t("bench.progress")} />
          <span className="text-[12.5px] text-mute">
            {t("bench.running", { done: progress.done, total: progress.total, task: progress.task })}
          </span>
        </div>
      )}
      {start.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, start.error)}</p>}
      <p className="text-xs text-mute wrap-anywhere">{t("bench.note")}</p>
      {(bench.data?.runs.length ?? 0) > 0 && (
        <ul className="grid gap-1.5" aria-label={t("bench.history")}>
          {bench.data!.runs.map((r) => (
            <RunRow key={r.id} run={r} ratio={ratio} when={formatDateTime(r.started_at, i18n.language)} />
          ))}
        </ul>
      )}
    </Card>
  );
}

export function isReady(run: BenchRun, ratio: number): boolean {
  return run.status === "finished" && run.total > 0 && run.passed / run.total >= ratio;
}

function RunRow({ run, ratio, when }: { run: BenchRun; ratio: number; when: string }) {
  const { t } = useTranslation();
  const ready = isReady(run, ratio);
  const remove = useDeleteBench();
  return (
    <li className="rounded-md border border-line">
      <details>
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-2.5 py-1.5 text-[12.5px]">
          <span className="font-semibold wrap-anywhere">{run.model}</span>
          <span className="text-mute">{t(`providers.${run.provider}`)}</span>
          <span>{t("bench.score", { passed: run.passed, total: run.total })}</span>
          {run.status === "finished" ? (
            <Pill tone={ready ? "ok" : "warn"}>{ready ? t("bench.ready") : t("bench.notReady")}</Pill>
          ) : (
            <Pill>{t(`bench.status.${run.status}`)}</Pill>
          )}
          <span className="text-mute">{when}</span>
          {run.status !== "running" && (
            <Button
              size="sm"
              variant="danger"
              className="ms-auto"
              disabled={remove.isPending}
              onClick={(e) => {
                e.preventDefault(); // a click on the summary would open the details too
                remove.mutate(run.id);
              }}
            >
              {t("bench.delete")}
            </Button>
          )}
        </summary>
        <div className="grid gap-1 border-t border-line px-2.5 py-2 text-xs">
          {run.error && <p className="text-rec wrap-anywhere">{errorText(t, run.error.code, run.error.params)}</p>}
          <table className="w-full text-left">
            <thead>
              <tr className="text-mute">
                <th className="pr-2 font-semibold">{t("bench.task")}</th>
                <th className="pr-2 font-semibold">{t("bench.result")}</th>
                <th className="pr-2 font-semibold">{t("bench.why")}</th>
                <th className="pr-2 font-semibold">{t("bench.steps")}</th>
              </tr>
            </thead>
            <tbody>
              {run.results.map((x) => (
                <tr key={x.id} className="align-top">
                  <td className="pr-2">{x.id}</td>
                  <td className={`pr-2 ${x.passed ? "text-ok" : "text-rec"}`}>{x.passed ? t("bench.pass") : t("bench.fail")}</td>
                  <td className="pr-2 wrap-anywhere">{x.passed ? "" : x.reason}</td>
                  <td className="pr-2 tabular-nums">{x.steps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </li>
  );
}
