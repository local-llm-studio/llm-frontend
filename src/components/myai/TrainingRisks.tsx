import { useTranslation } from "react-i18next";
import type { TrainCheck } from "@/api/myai";
import { Pill } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";

/** What the run in the form would do to the data, and its risks with a plain explanation each
 * (PHASE9 item 56). The levels come from heuristics, said so in the note. */
export function TrainingRisks({ check }: { check: TrainCheck }) {
  const { t, i18n } = useTranslation();
  const n = (v: number | null | undefined, digits = 0) => formatNumber(v ?? 0, i18n.language, digits);
  const risks = check.risks ?? [];
  return (
    <div className="grid gap-1.5 rounded-md border border-line p-2" role="group" aria-label={t("myai.risks.title")}>
      {check.records != null && (
        <span className="wrap-anywhere">
          {t("myai.risks.plan", {
            records: n(check.records),
            train: n(check.train),
            val: n(check.val),
            test: n(check.test),
            steps: n(check.steps),
            passes: n(check.passes, 1),
          })}
        </span>
      )}
      {risks.length === 0 ? (
        <span className="text-ok">{t("myai.risks.none")}</span>
      ) : (
        <ul className="grid gap-1">
          {risks.map((r) => (
            <li key={r.code} className="flex flex-wrap items-start gap-1.5">
              <Pill tone={r.level === "high" ? "default" : "warn"} className={r.level === "high" ? "border-rec text-rec" : undefined}>
                {t(`myai.risks.level.${r.level}`)}
              </Pill>
              <span className="min-w-0 flex-1 wrap-anywhere">
                {t(`myai.risks.codes.${r.code}`, {
                  ...r.params,
                  passes: n(Number(r.params.passes ?? 0), 1),
                  steps: n(Number(r.params.steps ?? 0)),
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <span className="text-xs text-mute wrap-anywhere">{t("myai.risks.heuristic")}</span>
    </div>
  );
}
