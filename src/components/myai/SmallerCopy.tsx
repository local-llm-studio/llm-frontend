import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage, errorText } from "@/api/client";
import { type AIExport, type Quant, useQuantize, useRegisterExport } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { Select } from "@/components/ui/input";

const QUANTS: Quant[] = ["q4_k_m", "q5_k_m", "q8_0"];
// sizes worth making a copy from (a Q4 file is already the small one)
const LARGE = ["f32", "f16", "bf16", "q8_0"];

/** A run's smaller copies (llama-quantize), and the control that makes one: F16 is about 3-4
 * times the size of Q4_K_M, too big for a small graphics card and slower to answer. */
export function SmallerCopy({ aiId, run, exports, disabled }: { aiId: string; run: string; exports: AIExport[]; disabled: boolean }) {
  const { t } = useTranslation();
  const { status, start } = useQuantize(aiId);
  const register = useRegisterExport(aiId);
  const [quant, setQuant] = useState<Quant>("q4_k_m");
  const own = exports.find((e) => e.run === run);
  const copies = exports.filter((e) => e.from_run === run);
  const running = status?.state === "running";
  const mine = status?.ai_id === aiId && status.run === run;
  if (!own) return null;
  const offer = LARGE.includes((own.quantization ?? "").toLowerCase());

  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      {copies.map((c) => (
        <span key={c.run} className="flex flex-wrap items-center gap-1.5">
          <Pill>{t("quantize.copy", { quant: (c.quantization ?? "").toUpperCase() })}</Pill>
          {c.registered ? (
            <Pill tone="ok">{t("myai.registered")}</Pill>
          ) : (
            <Button size="sm" variant="primary" disabled={register.isPending} onClick={() => register.mutate(c.run)}>
              {t("myai.register")}
            </Button>
          )}
        </span>
      ))}
      {offer && (
        <>
          <Select aria-label={t("quantize.size")} value={quant} disabled={running} onChange={(e) => setQuant(e.target.value as Quant)}>
            {QUANTS.filter((q) => q !== (own.quantization ?? "").toLowerCase()).map((q) => (
              <option key={q} value={q}>
                {t(`quantize.sizes.${q}`)}
              </option>
            ))}
          </Select>
          <Button size="sm" disabled={disabled || running || start.isPending} title={t("quantize.hint")} onClick={() => start.mutate({ run, quant })}>
            {t("quantize.make")}
          </Button>
        </>
      )}
      {mine && running && <span role="status">{t("quantize.running")}</span>}
      {mine && status?.state === "done" && !status.registered && <span className="text-warn wrap-anywhere">{t("quantize.notRegistered")}</span>}
      {mine && status?.state === "failed" && status.error && (
        <span role="alert" className="text-rec wrap-anywhere">
          {errorText(t, status.error.code, status.error.params)}
        </span>
      )}
      {(start.error ?? register.error) && <span className="text-rec wrap-anywhere">{errorMessage(t, start.error ?? register.error)}</span>}
    </div>
  );
}
