import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import { exportStats, type StatsRange, type StatsRow, useClearStats, useStats } from "@/api/stats";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { Pager, usePage } from "@/components/ui/Pager";

/** Usage per model and per day, from the replies already saved. Nothing extra is recorded. */
export function StatsPage() {
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState<StatsRange>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const stats = useStats(range);
  const clear = useClearStats();
  const data = stats.data;
  const n = (v: number | null, digits = 1) => (v == null ? "—" : formatNumber(v, i18n.language, digits));
  const seconds = (ms: number | null) => (ms == null ? "—" : t("message.seconds", { value: n(ms / 1000) }));
  const maxDay = Math.max(1, ...(data?.days.map((d) => d.replies) ?? []));
  const page = usePage(data?.days, range);

  // 👍 / 👎 and the share rated good, of the answers that were rated
  const rated = (r: StatsRow) => {
    const good = r.good ?? 0;
    const bad = r.bad ?? 0;
    return good + bad ? `👍 ${n(good, 0)} · 👎 ${n(bad, 0)} (${Math.round((good / (good + bad)) * 100)}%)` : "—";
  };
  const cells = (r: StatsRow) => (
    <>
      <td className="px-2 py-1 text-right">{n(r.replies, 0)}</td>
      <td className="px-2 py-1 text-right">{n(r.prompt_tokens, 0)}</td>
      <td className="px-2 py-1 text-right">{n(r.completion_tokens, 0)}</td>
      <td className="px-2 py-1 text-right">{n(r.avg_tokens_per_sec)}</td>
      <td className="px-2 py-1 text-right">{seconds(r.avg_duration_ms)}</td>
      <td className="px-2 py-1 text-right">{n(r.errors, 0)}</td>
      <td className="px-2 py-1 text-right" title={t("stats.ratedHint")}>
        {rated(r)}
      </td>
    </>
  );
  const head = (
    <>
      <th className="px-2 py-1 text-right">{t("stats.replies")}</th>
      <th className="px-2 py-1 text-right">{t("stats.promptTokens")}</th>
      <th className="px-2 py-1 text-right">{t("stats.completionTokens")}</th>
      <th className="px-2 py-1 text-right">{t("stats.tokensPerSec")}</th>
      <th className="px-2 py-1 text-right">{t("stats.duration")}</th>
      <th className="px-2 py-1 text-right">{t("stats.errors")}</th>
      <th className="px-2 py-1 text-right" title={t("stats.ratedHint")}>
        {t("stats.rated")}
      </th>
    </>
  );

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("stats.title")}</h2>
        <Button
          disabled={!data?.total.replies}
          onClick={() => {
            setExportError(null);
            void exportStats(range).then(saveFile, (e) => setExportError(errorMessage(t, e)));
          }}
        >
          {t("stats.export")}
        </Button>
        {confirmClear ? (
          <span className="flex items-center gap-2 text-[12.5px]">
            {t("stats.clearConfirm")}
            <Button variant="danger" disabled={clear.isPending} onClick={() => clear.mutate(undefined, { onSettled: () => setConfirmClear(false) })}>
              {t("stats.clearYes")}
            </Button>
            <Button onClick={() => setConfirmClear(false)}>{t("common.cancel")}</Button>
          </span>
        ) : (
          <Button variant="danger" disabled={!data?.total.replies} onClick={() => setConfirmClear(true)}>
            {t("stats.clear")}
          </Button>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] gap-4">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("stats.intro")}</p>
          <Card className="flex flex-wrap items-end gap-3 text-[12.5px]">
            <label className="grid gap-1">
              {t("activity.from")}
              <Input type="date" value={range.date_from ?? ""} onChange={(e) => setRange((r) => ({ ...r, date_from: e.target.value }))} />
            </label>
            <label className="grid gap-1">
              {t("activity.to")}
              <Input type="date" value={range.date_to ?? ""} onChange={(e) => setRange((r) => ({ ...r, date_to: e.target.value }))} />
            </label>
          </Card>
          {stats.isError && <p className="text-rec">{errorMessage(t, stats.error)}</p>}
          {exportError && <p className="text-rec">{exportError}</p>}
          {clear.isError && <p className="text-rec">{errorMessage(t, clear.error)}</p>}
          {data && data.total.replies === 0 && <p className="text-mute">{t("stats.empty")}</p>}

          {data && data.total.replies > 0 && (
            <>
              <Card>
                <CardTitle>{t("stats.perModel")}</CardTitle>
                <div className="overflow-x-auto">
                  <table className="w-full max-[899px]:min-w-[560px] text-[12.5px]">
                    <thead className="text-mute">
                      <tr>
                        <th className="px-2 py-1 text-left">{t("stats.model")}</th>
                        {head}
                      </tr>
                    </thead>
                    <tbody>
                      {data.models.map((m) => (
                        <tr key={`${m.provider}/${m.model}`} className="border-t border-line">
                          <td className="px-2 py-1 wrap-anywhere">
                            {m.model || t("stats.unknownModel")}
                            {m.provider && (
                              <span className="ml-1.5 text-mute">· {t(`providers.${m.provider}`, { defaultValue: m.provider })}</span>
                            )}
                          </td>
                          {cells(m)}
                        </tr>
                      ))}
                      <tr className="border-t border-line font-semibold">
                        <td className="px-2 py-1">{t("stats.total")}</td>
                        {cells(data.total)}
                      </tr>
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card>
                <CardTitle>{t("stats.perDay")}</CardTitle>
                <ul className="grid gap-1 text-[12.5px]" aria-label={t("stats.perDay")}>
                  {page.items.map((d) => (
                    <li key={d.day} className="grid grid-cols-[96px_1fr_auto] items-center gap-2">
                      <span className="text-mute">{d.day}</span>
                      <span className="h-3 rounded-sm bg-acc" style={{ width: `${(d.replies / maxDay) * 100}%` }} aria-hidden />
                      <span>
                        {t("stats.dayLine", { replies: n(d.replies, 0), tokens: n(d.completion_tokens, 0) })}
                      </span>
                    </li>
                  ))}
                </ul>
                <Pager {...page.pager} />
              </Card>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
