import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type MyAI, useExports, useRegisterExport } from "@/api/myai";
import { CopyButton } from "@/components/chat/CopyButton";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { formatGB, formatNumber } from "@/lib/format";

/** Training runs outside the app for now (llm-backend/training, docs/TRAINING_EXPERIMENT.md):
 * the steps with this AI's folder filled in, then Register for what the export step produced. */
export function TrainingPanel({ ai }: { ai: MyAI }) {
  const { t, i18n } = useTranslation();
  const exports = useExports(ai.id);
  const register = useRegisterExport(ai.id);
  const py = ".venv-train\\Scripts\\python";
  const steps = [
    { title: t("myai.trainSteps.setup"), cmd: "powershell -ExecutionPolicy Bypass -File training\\setup_env.ps1" },
    { title: t("myai.trainSteps.prepare"), cmd: `${py} -m training.prepare --ai "${ai.folder}" --input <dataset.jsonl> --exclude <eval.jsonl>` },
    { title: t("myai.trainSteps.train"), cmd: `${py} -m training.train_sft --config "${ai.folder}\\training\\run-001\\config.json"` },
    { title: t("myai.trainSteps.export"), cmd: `${py} -m training.export --ai "${ai.folder}" --run run-001 --ollama` },
  ];

  return (
    <div className="grid gap-2.5 border-t border-line pt-3" role="region" aria-label={t("myai.trainTitle")}>
      <span className="font-semibold">{t("myai.trainTitle")}</span>
      <p className="text-mute wrap-anywhere">{t("myai.trainIntro")}</p>
      <ol className="grid gap-2">
        {steps.map((s, i) => (
          <li key={i} className="grid gap-1">
            <span className="wrap-anywhere">
              {i + 1}. {s.title}
            </span>
            <div className="flex items-start gap-1.5">
              <code className="min-w-0 flex-1 rounded bg-code px-2 py-1 text-code-ink wrap-anywhere">{s.cmd}</code>
              <CopyButton text={s.cmd} label={t("myai.copyCommand")} className="px-2 py-0.5 text-xs" />
            </div>
          </li>
        ))}
      </ol>
      <p className="text-mute wrap-anywhere">{t("myai.trainNotes")}</p>

      <span className="font-semibold">{t("myai.exportsTitle")}</span>
      {exports.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, exports.error)}</p>}
      {exports.isSuccess && exports.data.length === 0 && <p className="text-mute wrap-anywhere">{t("myai.noExports")}</p>}
      <ul className="grid gap-1.5">
        {(exports.data ?? []).map((x) => (
          <li key={x.run} className="flex flex-wrap items-center gap-2 rounded-md border border-line px-2 py-1.5">
            <span className="font-semibold">{x.run}</span>
            {x.base_model && <Pill>{x.base_model}</Pill>}
            {x.bytes != null && <span className="text-mute">{t("models.gb", { value: formatGB(x.bytes, i18n.language, 2) })}</span>}
            {x.measured?.seconds != null && (
              <span className="text-mute">{t("myai.measured", {
                minutes: formatNumber(x.measured.seconds / 60, i18n.language, 1),
                vram: formatGB(x.measured.vram_peak_bytes ?? 0, i18n.language, 2),
              })}</span>
            )}
            <span className="flex-1" />
            {x.registered ? (
              <Pill tone="ok">{t("myai.registered")}</Pill>
            ) : (
              <Button size="sm" variant="primary" disabled={register.isPending} onClick={() => register.mutate(x.run)}>
                {t("myai.register")}
              </Button>
            )}
          </li>
        ))}
      </ul>
      {register.isError && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, register.error)}
        </p>
      )}
      <Button size="sm" className="justify-self-start" onClick={() => void exports.refetch()}>
        {t("myai.refreshExports")}
      </Button>
    </div>
  );
}
