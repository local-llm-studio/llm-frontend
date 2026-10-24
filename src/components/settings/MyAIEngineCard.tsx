import { useTranslation } from "react-i18next";
import { errorText } from "@/api/client";
import { useLlamaSetup, useLlamaStatus } from "@/api/llama";
import { type SettingsValues, useUpdateSettings } from "@/api/settings";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { CancelDownload } from "@/components/ui/CancelDownload";
import { Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

const CONTEXTS = [2048, 4096, 8192, 16384, 32768] as const;

/** Settings › My AI: how a chat with a My AI answers. Through LM Studio or Ollama (the model must
 * be there), or with the engine in the app (llama.cpp runs the AI's own file; neither is needed). */
export function MyAIEngineCard({ v }: { v: SettingsValues }) {
  const { t, i18n } = useTranslation();
  const update = useUpdateSettings();
  const status = useLlamaStatus().data;
  const { download, stop, remove } = useLlamaSetup();
  const engine = v["myai.engine"] ?? "provider";
  const mb = (b: number) => formatNumber(b / 1e6, i18n.language, 0);
  const downloading = status?.download.state === "downloading";
  const error = status?.download.state === "failed" ? status.download.error : null;

  return (
    <Card className="grid gap-3 text-[12.5px]">
      <CardTitle>{t("myaiEngine.title")}</CardTitle>
      <fieldset className="grid gap-2">
        <legend className="sr-only">{t("myaiEngine.title")}</legend>
        {(["provider", "builtin"] as const).map((k) => (
          <label key={k} className="flex items-start gap-2">
            <input type="radio" name="myai-engine" className="mt-0.5" checked={engine === k} onChange={() => update.mutate({ "myai.engine": k })} />
            <span className="grid gap-0.5">
              <span className="font-semibold wrap-anywhere">{t(`myaiEngine.${k}`)}</span>
              <span className="text-mute wrap-anywhere">{t(`myaiEngine.${k}Hint`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {engine === "builtin" && status && (
        <div className="grid gap-2 border-t border-line pt-3">
          <p className={status.installed ? "text-ok wrap-anywhere" : "text-mute wrap-anywhere"}>
            {status.installed ? t("myaiEngine.installed", { version: status.version }) : t("myaiEngine.notInstalled", { size: mb(status.bytes) })}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {!status.installed && (
              <Button variant="primary" disabled={downloading || download.isPending} onClick={() => download.mutate()}>
                {t("myaiEngine.download")}
              </Button>
            )}
            {status.installed && (
              <Button variant="danger" disabled={downloading || remove.isPending} onClick={() => remove.mutate()}>
                {t("python.remove")}
              </Button>
            )}
          </div>
          {downloading && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="status">{t("myaiEngine.progress", { done: mb(status.download.bytes), total: mb(status.download.total || status.bytes) })}</p>
              <CancelDownload url="/api/llama/cancel" refresh={[["llama-status"]]} />
            </div>
          )}
          {error && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorText(t, error.code, error.params)}
            </p>
          )}

          <label className="grid gap-1">
            <span>{t("myaiEngine.device")}</span>
            <Select
              className="justify-self-start"
              value={v["myai.engine_device"] ?? "gpu"}
              onChange={(e) => update.mutate({ "myai.engine_device": e.target.value as "gpu" | "cpu" })}
            >
              <option value="gpu">{t("myaiEngine.gpu")}</option>
              <option value="cpu">{t("myaiEngine.cpu")}</option>
            </Select>
          </label>
          <label className="grid gap-1">
            <span>{t("myaiEngine.context")}</span>
            <Select
              className="justify-self-start"
              value={v["myai.engine_context"] ?? 4096}
              onChange={(e) => update.mutate({ "myai.engine_context": Number(e.target.value) as (typeof CONTEXTS)[number] })}
            >
              {CONTEXTS.map((c) => (
                <option key={c} value={c}>
                  {formatNumber(c, i18n.language, 0)}
                </option>
              ))}
            </Select>
            <span className="text-mute wrap-anywhere">{t("myaiEngine.contextHint")}</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <span className="wrap-anywhere">{status.running ? t("myaiEngine.running", { model: status.model ?? "" }) : t("myaiEngine.idle")}</span>
            {status.running && (
              <Button size="sm" disabled={stop.isPending} onClick={() => stop.mutate()}>
                {t("myaiEngine.stop")}
              </Button>
            )}
          </div>
          <p className="text-mute wrap-anywhere">{t("myaiEngine.note")}</p>
        </div>
      )}
    </Card>
  );
}
