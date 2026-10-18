import { useTranslation } from "react-i18next";
import { useSystem } from "@/api/system";
import { type ModelKind, useStartDownload, useVoiceStatus } from "@/api/voice";
import { Button } from "@/components/ui/button";
import { formatGB } from "@/lib/format";
import { VoiceErrorText } from "./VoiceErrorText";
import { CancelDownload } from "@/components/ui/CancelDownload";

/** Download button and progress for a voice model. Downloads start only from this button. */
export function ModelDownload({ kind }: { kind: ModelKind }) {
  const { t, i18n } = useTranslation();
  const status = useVoiceStatus().data;
  const start = useStartDownload();
  const dataDisk = useSystem().data?.disks.find((d) => d.label === "data");
  const job = status?.downloads[kind];
  if (!job) return null;
  const gb = (b: number) => formatGB(b, i18n.language);
  const name = kind === "whisper" ? t("voice.whisperModel", { size: job.size }) : t("voice.ttsModel");

  if (job.state === "done") return <span className="text-ok">{t("voice.downloaded", { name })}</span>;
  if (job.state === "running") {
    const pct = job.total_bytes ? Math.min(100, (job.done_bytes / job.total_bytes) * 100) : 0;
    return (
      <div className="grid w-full max-w-[340px] gap-1" role="status">
        <span className="text-[12.5px] wrap-anywhere">
          {t("voice.downloading", { name, done: gb(job.done_bytes), total: job.total_bytes ? gb(job.total_bytes) : "?" })}
        </span>
        <div className="h-2 overflow-hidden rounded-full bg-line">
          <i className="block h-full bg-acc" style={{ width: `${pct}%` }} />
        </div>
        <div>
          <CancelDownload url="/api/voice/download/cancel" body={{ kind, size: job.size }} refresh={[["voice"]]} />
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-1">
      <Button size="sm" onClick={() => start.mutate({ kind, size: job.size ?? undefined })} disabled={start.isPending}>
        {t("voice.download", { name })}
      </Button>
      <small className="text-mute wrap-anywhere">
        {t("voice.downloadHint")}
        {dataDisk?.status === "ok" && ` ${t("voice.freeSpace", { free: gb(dataDisk.free_bytes) })}`}
      </small>
      {(start.isError || job.state === "error") && (
        <span role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {start.isError ? <VoiceErrorText error={start.error} /> : t("errors.DOWNLOAD_FAILED")}
        </span>
      )}
    </div>
  );
}
