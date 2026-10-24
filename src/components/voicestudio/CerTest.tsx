// How well a speech model hears this voice. It transcribes the accepted takes
// and compares with their exact text: character error rate (CER), lower is better. Earlier tests
// stay listed, so two models can be compared on the same takes.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage, errorText } from "@/api/client";
import { type Voice, useCerActions, useCerRuns } from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatDateTime, formatNumber } from "@/lib/format";

const MODELS = ["lao-buzzasr", "large-v3", "medium", "small"] as const;

export function CerTest({ voice }: { voice: Voice }) {
  const { t, i18n } = useTranslation();
  const data = useCerRuns(voice.id).data;
  const actions = useCerActions(voice.id);
  const [model, setModel] = useState<string>(MODELS[0]);
  const running = data?.runs?.some((r) => r.status === "running");
  const pct = (v: number | null) => (v == null ? "—" : `${formatNumber(v * 100, i18n.language, 1)}%`);
  const name = (m: string) => (m === "lao-buzzasr" ? t("voice.laoAsr") : m);
  if (!data || !Array.isArray(data.runs)) return null; // (a backend without this feature answers otherwise)
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("cer.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("cer.intro", { count: data.takes })}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={t("cer.model")} value={model} onChange={(e) => setModel(e.target.value)}>
          {MODELS.map((m) => (
            <option key={m} value={m}>
              {name(m)}
            </option>
          ))}
        </Select>
        {running ? (
          <Button size="sm" variant="ghost" onClick={() => actions.cancel.mutate()}>
            {t("common.cancel")}
          </Button>
        ) : (
          <Button size="sm" variant="primary" disabled={data.takes === 0 || actions.start.isPending} onClick={() => actions.start.mutate({ model, language: "" })}>
            {t("cer.start")}
          </Button>
        )}
        {data.progress && (
          <span role="status" className="text-mute">
            {t("cer.progress", { done: data.progress.done, total: data.progress.total })}
          </span>
        )}
      </div>
      {actions.start.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.start.error)}</p>}
      {data.runs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full max-[899px]:min-w-[560px]">
            <thead className="text-mute">
              <tr>
                <th className="px-2 py-1 text-left">{t("cer.when")}</th>
                <th className="px-2 py-1 text-left">{t("cer.model")}</th>
                <th className="px-2 py-1 text-right">CER</th>
                <th className="px-2 py-1 text-right">{t("cer.takes")}</th>
                <th className="px-2 py-1 text-right">{t("cer.speed")}</th>
                <th className="px-2 py-1" />
              </tr>
            </thead>
            <tbody>
              {data.runs.map((r) => (
                <tr key={r.id} className="border-t border-line align-top">
                  <td className="px-2 py-1">{formatDateTime(r.created_at, i18n.language)}</td>
                  <td className="px-2 py-1 wrap-anywhere">
                    {name(r.model)} {r.device && <span className="text-mute">({r.device.toUpperCase()})</span>}
                    {r.status !== "done" && <Pill tone={r.status === "failed" ? "warn" : "default"}>{t(`cer.status.${r.status}`)}</Pill>}
                    {r.error && <p className="text-rec">{errorText(t, r.error, { model: r.model })}</p>}
                    {r.results.length > 0 && (
                      <details>
                        <summary className="cursor-pointer text-mute">{t("cer.details")}</summary>
                        <ul className="grid gap-1 pt-1">
                          {r.results.map((x) => (
                            <li key={x.take_id} className="grid gap-0.5 border-t border-line pt-1">
                              <span className="wrap-anywhere">{x.text}</span>
                              <span className="text-mute wrap-anywhere">
                                {t("cer.heard")} {x.heard || "—"} · CER {pct(x.cer)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                  <td className="px-2 py-1 text-right font-semibold">{pct(r.cer)}</td>
                  <td className="px-2 py-1 text-right">{r.takes}</td>
                  <td className="px-2 py-1 text-right">
                    {r.seconds != null && r.takes ? t("cer.perTake", { s: formatNumber(r.seconds / r.takes, i18n.language, 1) }) : "—"}
                  </td>
                  <td className="px-2 py-1 text-right">
                    {r.status !== "running" && (
                      <Button size="sm" variant="danger" onClick={() => actions.remove.mutate(r.id)}>
                        {t("cer.delete")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-mute wrap-anywhere">{t("cer.note")}</p>
    </Card>
  );
}
