import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateChat } from "@/api/chats";
import type { ChatDetail, ChatParams } from "@/api/types";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

const label = "grid gap-[3px] text-[12.5px] text-mute";

interface Props {
  chat: ChatDetail;
  /** Ollama accepts a context length per request; LM Studio sets it when loading the model. */
  contextPerRequest: boolean;
  modelContext: number | null;
}

/** Temperature, max tokens and context length. Empty means "use the provider's default". */
export function ParamFields({ chat, contextPerRequest, modelContext }: Props) {
  const { t, i18n } = useTranslation();
  const update = useUpdateChat(chat.id);
  const p = chat.params;
  const [maxTokens, setMaxTokens] = useState(p.max_tokens?.toString() ?? "");
  const [numCtx, setNumCtx] = useState(p.num_ctx?.toString() ?? "");
  const [temperature, setTemperature] = useState(p.temperature);

  const save = (changes: Partial<ChatParams>) => {
    const next = { ...p, ...changes };
    for (const k of Object.keys(next) as (keyof ChatParams)[]) if (next[k] == null) delete next[k];
    update.mutate({ params: next });
  };
  const toInt = (v: string) => (v.trim() === "" ? undefined : Math.max(1, Math.round(Number(v))) || undefined);

  return (
    <>
      <div className={label}>
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="p-temp">{t("panel.temperature")}</label>
          <span className="text-ink">
            {temperature == null ? t("panel.default") : formatNumber(temperature, i18n.language)}
          </span>
        </div>
        <input
          id="p-temp"
          type="range"
          min={0}
          max={2}
          step={0.1}
          value={temperature ?? 0.7}
          onChange={(e) => setTemperature(Number(e.target.value))}
          onPointerUp={() => temperature != null && save({ temperature })}
          onKeyUp={() => temperature != null && save({ temperature })}
          className="accent-acc"
        />
        {temperature != null && (
          <button
            type="button"
            className="justify-self-start text-acc underline"
            onClick={() => {
              setTemperature(undefined);
              save({ temperature: undefined });
            }}
          >
            {t("panel.useDefault")}
          </button>
        )}
      </div>

      <label className={label}>
        {t("panel.maxTokens")}
        <Input
          type="number"
          min={1}
          inputMode="numeric"
          placeholder={t("panel.default")}
          value={maxTokens}
          onChange={(e) => setMaxTokens(e.target.value)}
          onBlur={() => toInt(maxTokens) !== p.max_tokens && save({ max_tokens: toInt(maxTokens) })}
        />
      </label>

      <label className={label}>
        {t("panel.contextLength")}
        <Input
          type="number"
          min={256}
          step={1024}
          inputMode="numeric"
          disabled={!contextPerRequest}
          placeholder={
            contextPerRequest
              ? t("panel.default")
              : modelContext
                ? formatNumber(modelContext, i18n.language, 0)
                : t("common.notAvailable")
          }
          value={contextPerRequest ? numCtx : ""}
          aria-describedby={contextPerRequest ? undefined : "p-ctx-hint"}
          onChange={(e) => setNumCtx(e.target.value)}
          onBlur={() => toInt(numCtx) !== p.num_ctx && save({ num_ctx: toInt(numCtx) })}
        />
        {!contextPerRequest && (
          <span id="p-ctx-hint" className="wrap-anywhere">
            {t("panel.contextSetOnLoad", { provider: t(`providers.${chat.provider ?? "lmstudio"}`) })}
          </span>
        )}
      </label>
    </>
  );
}
