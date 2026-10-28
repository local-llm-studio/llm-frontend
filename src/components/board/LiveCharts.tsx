import { useTranslation } from "react-i18next";
import type { LossPoint } from "@/api/myai";
import { MultiChart } from "@/components/board/MultiChart";
import { type BoardMetric, metricFormat, series } from "@/lib/board";
import { formatNumber } from "@/lib/format";

// besides the loss chart: how the run is going (learning rate, stability, learning by heart)
// and how the PC copes (speed, graphics memory, load, temperature)
const LIVE: BoardMetric[] = ["learning_rate", "grad_norm", "gap", "speed", "tokens_per_sec", "vram_used", "gpu_util", "gpu_temp", "ram_used", "disk_free"];

/** Small charts of one run while it trains (and after), each only once it has numbers. */
export function LiveCharts({ history, name }: { history: LossPoint[]; name: string }) {
  const { t, i18n } = useTranslation();
  const charts = LIVE.map((m) => ({ metric: m, points: series(history, m, "step") })).filter((c) => c.points.length > 0);
  if (charts.length === 0) return null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2 min-[700px]:grid-cols-2">
      {charts.map((c) => (
        <MultiChart
          key={c.metric}
          title={t(`board.metrics.${c.metric}`)}
          series={[{ key: name, name, color: "var(--run-1)", points: c.points }]}
          xLabel={(v) => t("board.atStep", { step: formatNumber(v, i18n.language, 0) })}
          format={metricFormat(c.metric, i18n.language)}
          height={140}
        />
      ))}
    </div>
  );
}
