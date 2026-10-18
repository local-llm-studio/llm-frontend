import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage, errorText } from "@/api/client";
import { useSettings, useUpdateSettings } from "@/api/settings";
import { useUpdateAction, useUpdates } from "@/api/updates";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTime, formatGB } from "@/lib/format";
import { CancelDownload } from "@/components/ui/CancelDownload";

/** Settings > Updates: off by default; checking sends only the version number. Never installs
 * silently: a checked download is opened for you after a backup (desktop app). */
export function UpdatesCard() {
  const { t, i18n } = useTranslation();
  const v = useSettings().data?.values;
  const save = useUpdateSettings();
  const updates = useUpdates();
  const action = useUpdateAction();
  const [feed, setFeed] = useState<string | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  if (!v) return null;
  const rel = updates.data?.release;
  const dl = updates.data?.download;
  const gb = (b: number | null | undefined) => formatGB(b ?? 0, i18n.language, 2);

  return (
    <Card className="grid gap-2.5 text-[12.5px]">
      <CardTitle>{t("updates.title")}</CardTitle>
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-0.5" checked={v["updates.enabled"]} onChange={(e) => save.mutate({ "updates.enabled": e.target.checked })} />
        <span>
          {t("updates.enable")}
          <span className="block text-mute">{t("updates.enableHint")}</span>
        </span>
      </label>
      <label className="grid max-w-[560px] gap-1 text-mute">
        {t("updates.feed")}
        <Input
          value={feed ?? v["updates.feed_url"]}
          onChange={(e) => setFeed(e.target.value)}
          onBlur={() => feed !== null && feed !== v["updates.feed_url"] && save.mutate({ "updates.feed_url": feed })}
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Button disabled={!v["updates.enabled"] || action.isPending} onClick={() => action.mutate("check")}>
          {t("updates.check")}
        </Button>
        <span className="text-mute">
          {t("updates.version", { version: updates.data?.current ?? "" })}
          {v["updates.last_check"] && ` · ${t("updates.lastCheck", { date: formatDateTime(v["updates.last_check"], i18n.language) })}`}
        </span>
      </div>
      {rel && !rel.newer && <p className="text-ok">{t("updates.upToDate")}</p>}
      {rel?.newer && (
        <div className="grid gap-1.5 rounded-md border border-acc p-2.5">
          <div className="font-semibold">{t("updates.available", { version: rel.version })}</div>
          {rel.notes && <p className="max-h-40 overflow-auto whitespace-pre-wrap wrap-anywhere">{rel.notes}</p>}
          <p className="text-warn">{t("updates.unsigned")}</p>
          {rel.page && (
            <a className="justify-self-start text-acc underline" href={rel.page} target="_blank" rel="noopener noreferrer">
              {t("updates.openPage")}
            </a>
          )}
          {!rel.checksums && <p className="text-mute">{t("updates.noChecksum")}</p>}
          {rel.installer && rel.checksums && (!dl || dl.state === "error" || dl.state === "cancelled") && (
            <Button className="justify-self-start" variant="primary" disabled={action.isPending} onClick={() => action.mutate("download")}>
              {t("updates.download", { size: gb(rel.installer.size) })}
            </Button>
          )}
          {dl?.state === "running" && (
            <div className="flex flex-wrap items-center gap-2">
              <span>{t("updates.downloading", { done: gb(dl.done_bytes), total: gb(dl.total_bytes) })}</span>
              <CancelDownload url="/api/updates/cancel" refresh={[["updates"]]} />
            </div>
          )}
          {dl?.state === "error" && dl.error_code && <span className="text-rec">{errorText(t, dl.error_code)}</span>}
          {dl?.state === "verified" && (
            <div className="grid gap-1">
              <span className="text-ok">{t("updates.verified")}</span>
              {window.desktop ? (
                <Button
                  className="justify-self-start"
                  variant="primary"
                  onClick={() =>
                    void window.desktop?.openInstaller().then((r) => setOpening(r.opened ? null : (r.error ?? "UNKNOWN")))
                  }
                >
                  {t("updates.install")}
                </Button>
              ) : (
                <span className="text-mute wrap-anywhere">{t("updates.runYourself", { path: dl.path ?? "" })}</span>
              )}
              {opening && <span className="text-rec">{errorText(t, opening)}</span>}
            </div>
          )}
        </div>
      )}
      {(action.isError || save.isError) && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, action.error ?? save.error)}
        </p>
      )}
    </Card>
  );
}
