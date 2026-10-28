import { useTranslation } from "react-i18next";
import type { TrainBody, TrainCheck } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";

// a fix for a risk: settings for the form, or going to the Training data page
type Fix = Partial<TrainBody> | "addData";
const FIX_EPOCHS = 3; // passes over the data that usually suit a small set

/** The one-click fix offered for a risk, if any. */
function fixFor(code: string): { fix: Fix; label: string } | null {
  if (code === "MANY_PASSES") return { fix: { max_steps: -1, epochs: FIX_EPOCHS }, label: "riskFix.epochs" };
  if (code === "FEW_RECORDS" || code === "NO_VALIDATION") return { fix: "addData", label: "riskFix.addData" };
  if (code === "FROM_MEMORIZED") return { fix: { from_run: null }, label: "riskFix.fromBase" };
  return null;
}

/** What the run in the form would do to the data, and its risks with a plain explanation each
 * (and a fix where there is one). The levels come from heuristics, said so in the note. */
export function TrainingRisks({ check, onFix }: { check: TrainCheck; onFix?: (fix: Fix) => void }) {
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
              {onFix && fixFor(r.code) && (
                <Button size="sm" variant="ghost" onClick={() => onFix(fixFor(r.code)!.fix)}>
                  {t(fixFor(r.code)!.label, { epochs: FIX_EPOCHS })}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <span className="text-xs text-mute wrap-anywhere">{t("myai.risks.heuristic")}</span>
    </div>
  );
}
