import { useTranslation } from "react-i18next";
import { errorText } from "@/api/client";
import { usePythonSetup, usePythonStatus } from "@/api/python";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { CancelDownload } from "@/components/ui/CancelDownload";

/** Settings › System: Python for "Run" under code in answers (Phase 11 item 85). */
export function PythonCard() {
  const { t, i18n } = useTranslation();
  const status = usePythonStatus().data;
  const { download, remove } = usePythonSetup();
  if (!status) return null;
  const downloading = status.state === "downloading";
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("python.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("python.intro")}</p>
      {status.installed ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-ok">{t("python.installed", { version: status.version })}</span>
          <Button size="sm" variant="danger" disabled={remove.isPending} onClick={() => remove.mutate()}>
            {t("python.remove")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={downloading || download.isPending} onClick={() => download.mutate()}>
            {t("python.download")}
          </Button>
          {downloading && (
            <span role="status">
              {t("python.progress", {
                done: status.done,
                total: status.total,
                mb: formatNumber(status.bytes / 1_000_000, i18n.language, 1),
              })}
            </span>
          )}
          {downloading && <CancelDownload url="/api/sandbox/python/cancel" refresh={[["python-status"]]} />}
        </div>
      )}
      {status.state === "failed" && status.error && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorText(t, status.error.code, status.error.params)}
        </p>
      )}
    </Card>
  );
}
