import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { useBaseModels, useFindOriginals, useOriginals } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { useSystem } from "@/api/system";
import { Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatGB } from "@/lib/format";

export const DEFAULT_BASE = "unsloth/Qwen2.5-0.5B-Instruct"; // measured on a 4 GB GPU (docs/TRAINING_EXPERIMENT.md)

/** The model an AI is trained from: its base when that is a Hugging Face repository (older AIs
 * name an installed chat model instead, which cannot be trained: then the default). */
export function trainBaseOf(ai: { base_provider: string | null; base_model: string | null }): string {
  return ai.base_provider === "huggingface" && ai.base_model ? ai.base_model : DEFAULT_BASE;
}

const OTHER = "__other__";

/** Pick a checked base model (size, license, how it fits this GPU) or type another repository. */
export function BaseModelPicker({ value, onChange }: { value: string; onChange: (repo: string) => void }) {
  const { t, i18n } = useTranslation();
  const data = useBaseModels().data;
  const models = Array.isArray(data) ? data : [];
  const gpu = useSystem().data?.gpu;
  const vramGb = gpu?.status === "ok" ? gpu.vram_total_bytes / 2 ** 30 : null;
  const known = models.find((m) => m.repo === value);
  const [other, setOther] = useState(false);
  const typing = other || (!!value && models.length > 0 && !known);
  // rough guide only: 0.5B used about 1.4 GB here; bigger models need more (measure)
  const fit = (b: number) => (b <= 1.7 ? "small" : "large");

  return (
    <div className="grid gap-1">
      <label className="grid gap-1">
        {t("myai.job.baseModel")}
        <Select
          value={typing ? OTHER : value}
          onChange={(e) => (e.target.value === OTHER ? setOther(true) : (setOther(false), onChange(e.target.value)))}
        >
          {models.map((m) => (
            <option key={m.repo} value={m.repo}>
              {[
                m.repo,
                m.params_b != null && `${m.params_estimated ? "≈" : ""}${m.params_b}B`,
                m.license,
                m.from_gguf && `← ${m.from_gguf}`,
                m.downloaded_bytes != null && `✓ ${t("trainBase.downloadedShort")}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </option>
          ))}
          <option value={OTHER}>{t("trainBase.other")}</option>
        </Select>
      </label>
      {typing && (
        <Input aria-label={t("trainBase.otherRepo")} placeholder="owner/model" value={value} onChange={(e) => onChange(e.target.value.trim())} />
      )}
      {known && (
        <div className="flex flex-wrap items-center gap-1.5">
          {known.downloaded_bytes != null ? (
            <Pill tone="ok">{t("trainBase.downloaded", { size: formatGB(known.downloaded_bytes, i18n.language, 2) })}</Pill>
          ) : (
            <Pill className="whitespace-normal wrap-anywhere">
              {known.weights_bytes
                ? t("trainBase.toDownload", { size: formatGB(known.weights_bytes, i18n.language, 2) })
                : t("trainBase.notDownloaded")}
            </Pill>
          )}
          {known.from_gguf && <Pill className="whitespace-normal wrap-anywhere">{t("trainBase.originalOf", { gguf: known.from_gguf })}</Pill>}
          {known.gated && (
            <Pill tone="warn" className="whitespace-normal wrap-anywhere">
              {t("trainBase.gated")}
            </Pill>
          )}
          {known.license && <Pill>{t("trainBase.license", { license: known.license })}</Pill>}
          {(known.note === "downloaded" || known.note === "original") && (
            <Pill tone="warn" className="whitespace-normal wrap-anywhere">
              {t("trainBase.notChecked")}
            </Pill>
          )}
          {known.note === "measured" && <Pill tone="ok">{t("trainBase.measured")}</Pill>}
          {known.note === "thai_untested" && <Pill tone="warn">{t("trainBase.thaiUntested")}</Pill>}
          {vramGb !== null && vramGb < 6 && known.params_b != null && fit(known.params_b) === "large" && (
            <Pill tone="warn">{t("trainBase.tooBig")}</Pill>
          )}
          {!known.answers_only && <Pill>{t("trainBase.wholeText")}</Pill>}
        </div>
      )}
      <span className="text-mute wrap-anywhere">{t("myai.job.baseModelHint")}</span>
      <FindOriginals />
    </div>
  );
}

/** The GGUF models downloaded for chat cannot be trained; their originals on Hugging Face can.
 * Looked up only when asked (network); the list keeps what was found. */
function FindOriginals() {
  const { t, i18n } = useTranslation();
  const last = useOriginals().data;
  const find = useFindOriginals();
  const items = last?.items ?? [];
  const trainable = items.filter((o) => o.status === "trainable");
  const others = items.filter((o) => o.status !== "trainable");
  return (
    <div className="grid gap-1 rounded-md border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={find.isPending} onClick={() => find.mutate()}>
          {find.isPending ? t("trainBase.finding") : t("trainBase.findOriginals")}
        </Button>
        {last?.checked_at && (
          <span className="text-mute wrap-anywhere">
            {t("trainBase.found", {
              trainable: trainable.length,
              total: items.length,
              when: new Date(last.checked_at).toLocaleString(i18n.language),
            })}
          </span>
        )}
      </div>
      <span className="text-mute wrap-anywhere">{t("trainBase.findHint")}</span>
      {others.length > 0 && (
        <ul className="grid gap-0.5 text-xs text-mute">
          {others.map((o) => (
            <li key={o.gguf} className="wrap-anywhere">
              {o.gguf}: {t(`trainBase.status.${o.status}`)}
            </li>
          ))}
        </ul>
      )}
      {find.error && <p className="text-rec wrap-anywhere">{errorMessage(t, find.error)}</p>}
    </div>
  );
}
