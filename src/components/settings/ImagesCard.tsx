import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorText } from "@/api/client";
import { useImageSetup, useImageStatus } from "@/api/images";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { CancelDownload } from "@/components/ui/CancelDownload";

/** Settings › System: pictures made on this PC (Phase 12 item 99). */
export function ImagesCard() {
  const { t, i18n } = useTranslation();
  const status = useImageStatus().data;
  const { download, remove } = useImageSetup();
  const [model, setModel] = useState("sd15");
  if (!status) return null;
  const downloading = status.state === "downloading";
  const gb = (b: number) => formatNumber(b / 1e9, i18n.language, 1);
  const chosen = status.available.find((m) => m.key === model);
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("images.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("images.intro")}</p>
      {status.models.length > 0 && (
        <p className="text-ok wrap-anywhere">
          {t("images.installed", { models: status.available.filter((m) => status.models.includes(m.key)).map((m) => m.name).join(", ") })}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={t("images.model")} value={model} onChange={(e) => setModel(e.target.value)}>
          {status.available.map((m) => (
            <option key={m.key} value={m.key}>
              {m.name} ({gb(m.bytes)} GB)
            </option>
          ))}
        </Select>
        <Button variant="primary" disabled={downloading || download.isPending || status.models.includes(model)} onClick={() => download.mutate(model)}>
          {t("images.download")}
        </Button>
        {(status.engine || status.models.length > 0) && (
          <Button variant="danger" disabled={downloading} onClick={() => remove.mutate()}>
            {t("python.remove")}
          </Button>
        )}
      </div>
      {chosen && <p className="text-mute wrap-anywhere">{t("images.license", { license: chosen.license })}</p>}
      {model === "sdxl-turbo" && <p className="text-warn wrap-anywhere">{t("images.sdxlWarning")}</p>}
      {downloading && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status">
            {t("images.progress", { file: status.file, done: gb(status.bytes), total: status.total ? gb(status.total) : "?" })}
          </p>
          <CancelDownload url="/api/images/cancel" refresh={[["image-status"]]} />
        </div>
      )}
      {status.state === "failed" && status.error && <p role="alert" className="text-rec wrap-anywhere">{errorText(t, status.error.code, status.error.params)}</p>}
    </Card>
  );
}
