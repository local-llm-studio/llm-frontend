// "Install" for an optional part (voice, Knowledge, Lao translation, Agent delete), into the app's
// own Python: the same installer as the first-start setup, so the desktop app needs no command
// line. pip downloads from PyPI, so it asks first and says how much.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type ExtraName, useExtras, useInstallExtra } from "@/api/extras";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { CancelDownload } from "@/components/ui/CancelDownload";

export function ExtraInstall({ name, command }: { name: ExtraName; command?: string }) {
  const { t } = useTranslation();
  const extras = useExtras();
  const install = useInstallExtra();
  const [asking, setAsking] = useState(false);
  const e = extras.data?.extras?.[name];
  const job = extras.data?.job;
  const busy = install.isPending || job?.state === "running";
  // the installer's status is not known (e.g. an older backend): the command still helps
  if (!e) return command ? <code className="text-xs select-all wrap-anywhere">{command}</code> : null;
  const mine = job?.name === name ? job : null;

  return (
    <div className="grid gap-1 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2">
        {e.installed ? (
          <Pill tone="ok">{t("setup.installed")}</Pill>
        ) : asking ? (
          <>
            <span className="text-warn">{t("setup.confirm", { mb: e.approx_mb })}</span>
            <Button size="sm" variant="primary" disabled={busy} onClick={() => install.mutate(name, { onSettled: () => setAsking(false) })}>
              {t("setup.installYes")}
            </Button>
            <Button size="sm" onClick={() => setAsking(false)}>
              {t("common.cancel")}
            </Button>
          </>
        ) : (
          <Button size="sm" variant="primary" disabled={busy} onClick={() => setAsking(true)}>
            {t("setup.install")}
          </Button>
        )}
      </div>
      {mine && (
        <div className="grid gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={mine.state === "error" ? "text-rec" : mine.state === "done" ? "text-ok" : "text-warn"}>
              {t(`setup.job.${mine.state}`)}
            </span>
            {mine.state === "running" && <CancelDownload url="/api/extras/cancel" refresh={[["extras"]]} />}
          </div>
          <pre className="max-h-32 overflow-auto rounded-md bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">{mine.log.slice(-8).join("\n")}</pre>
        </div>
      )}
      {install.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, install.error)}</p>}
      {command && !e.installed && (
        // for people who prefer the command line (or when the button cannot run pip)
        <details className="text-mute">
          <summary className="cursor-pointer">{t("setup.byCommand")}</summary>
          <code className="mt-1 block text-xs select-all wrap-anywhere">{command}</code>
        </details>
      )}
    </div>
  );
}
