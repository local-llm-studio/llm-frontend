// The training scripts' own output (warnings, tracebacks, llama.cpp's export lines): shown while a
// run trains, for a finished run, and on the training board.
import { useState } from "react";
import { useTranslation } from "react-i18next";

// lines of the scripts' output that are worth a look: warnings, errors, tracebacks, memory
const PROBLEM_LINE = /warn|error|traceback|exception|nan\b|out of memory|cuda|killed/i;

/** The scripts' own output (not the progress events), with only the warnings and errors on
 * demand; opened by itself when the run failed or stopped by itself. */
export function JobLog({
  lines,
  open,
  title,
  empty,
  onToggle,
}: {
  lines: string[];
  open: boolean;
  title?: string;
  /** shown when there are no lines (e.g. still loading, or none kept) */
  empty?: string;
  /** opened or closed: a log read only when opened loads then */
  onToggle?: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const [problemsOnly, setProblemsOnly] = useState(false);
  const problems = lines.filter((l) => PROBLEM_LINE.test(l));
  const shown = problemsOnly ? problems : lines;
  return (
    <details open={open || undefined} onToggle={onToggle && ((e) => onToggle(e.currentTarget.open))}>
      <summary className="cursor-pointer text-mute">
        {title ?? t("myai.job.log")}
        {problems.length > 0 && <span className="ms-1.5 text-warn">{t("jobLog.problems", { count: problems.length })}</span>}
      </summary>
      {lines.length === 0 && empty ? (
        <p className="my-1 text-mute">{empty}</p>
      ) : (
        <>
          <label className="my-1 flex items-center gap-1.5">
            <input type="checkbox" checked={problemsOnly} onChange={(e) => setProblemsOnly(e.target.checked)} />
            {t("jobLog.only")}
          </label>
          <pre className="max-h-48 overflow-auto rounded bg-code p-2 text-[11px] whitespace-pre-wrap text-code-ink">{shown.join("\n") || t("jobLog.none")}</pre>
        </>
      )}
    </details>
  );
}
