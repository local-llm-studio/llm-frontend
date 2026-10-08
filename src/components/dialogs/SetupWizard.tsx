import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useProviders } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { type ExtraName, useExtras, useInstallExtra } from "@/api/extras";
import { useSettings, useUpdateSettings } from "@/api/settings";
import { useSystem } from "@/api/system";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Pill } from "@/components/ui/card";

const OPTIONAL: ExtraName[] = ["voice", "rag", "translate"];

/** First run: what was found on this PC, and the optional parts to add (each only on a click). */
export function SetupWizard() {
  const v = useSettings().data?.values;
  if (v?.["app.setup_done"] !== false) return null;
  return <Wizard />;
}

function Wizard() {
  const { t } = useTranslation();
  const update = useUpdateSettings();
  const providers = useProviders();
  const system = useSystem();
  const extras = useExtras();
  const install = useInstallExtra();
  const [asking, setAsking] = useState<ExtraName | null>(null);
  const job = extras.data?.job;
  const busy = job?.state === "running";
  const gpu = system.data?.gpu;
  const finish = () => update.mutate({ "app.setup_done": true });

  return (
    <Dialog open onOpenChange={(open) => !open && finish()}>
      <DialogContent
        title={t("setup.title")}
        description={t("setup.intro")}
        className="w-[min(620px,94vw)]"
        onPointerDownOutside={(e) => e.preventDefault()}
        footer={
          <Button variant="primary" disabled={busy} onClick={finish}>
            {t("setup.done")}
          </Button>
        }
      >
        <div className="grid gap-4 px-[18px] py-3.5 text-[13px]">
          <section className="grid gap-1.5">
            <h4 className="font-semibold">{t("setup.providers")}</h4>
            {(providers.data ?? []).map((p) => (
              <div key={p.name} className="flex flex-wrap items-center gap-2">
                <Pill tone={p.reachable ? "ok" : "warn"}>
                  {t(p.reachable ? "setup.found" : "setup.notFound")}
                </Pill>
                <span className="font-semibold">{t(`providers.${p.name}`)}</span>
                <span className="text-mute">{p.base_url}</span>
              </div>
            ))}
            {providers.data?.every((p) => !p.reachable) && <p className="text-warn">{t("setup.noProvider")}</p>}
          </section>

          <section className="grid gap-1.5">
            <h4 className="font-semibold">{t("setup.gpu")}</h4>
            <p className={gpu?.status === "ok" ? "" : "text-mute"}>
              {gpu?.status === "ok"
                ? t("setup.gpuFound", { name: gpu.name })
                : t("setup.gpuNone")}
            </p>
          </section>

          <section className="grid gap-2">
            <h4 className="font-semibold">{t("setup.extras")}</h4>
            <p className="text-mute">{t("setup.extrasHint")}</p>
            {OPTIONAL.map((name) => {
              const e = extras.data?.extras[name];
              if (!e) return null;
              return (
                <div key={name} className="grid gap-1 rounded-md border border-line p-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{t(`setup.extra.${name}`)}</span>
                    {e.installed ? (
                      <Pill tone="ok">{t("setup.installed")}</Pill>
                    ) : asking === name ? (
                      <>
                        <span className="text-warn">{t("setup.confirm", { mb: e.approx_mb })}</span>
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={busy}
                          onClick={() => install.mutate(name, { onSettled: () => setAsking(null) })}
                        >
                          {t("setup.installYes")}
                        </Button>
                        <Button size="sm" onClick={() => setAsking(null)}>
                          {t("common.cancel")}
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" disabled={busy} onClick={() => setAsking(name)}>
                        {t("setup.install")}
                      </Button>
                    )}
                  </div>
                  <span className="text-mute">{t(`setup.extraHint.${name}`)}</span>
                  {job?.name === name && (
                    <div className="grid gap-1">
                      <span className={job.state === "error" ? "text-rec" : job.state === "done" ? "text-ok" : "text-warn"}>
                        {t(`setup.job.${job.state}`)}
                      </span>
                      <pre className="max-h-32 overflow-auto rounded-md bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">
                        {job.log.slice(-8).join("\n")}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
            {install.isError && <p className="text-rec">{errorMessage(t, install.error)}</p>}
          </section>
          <p className="text-mute">{t("setup.later")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
