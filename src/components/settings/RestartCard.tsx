import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import { useTraining, useTrainingSetup } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";

type Phase = "idle" | "confirm" | "restarting" | "failed";

/** Restart the backend (after updating the code or installing an extra). The page waits for it
 * to answer again, then reloads. Not while training or a setup step runs: they would stop. */
export function RestartCard() {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const job = useTraining().data?.job;
  const task = useTrainingSetup().data?.task;
  const busy = (!!job && ["running", "stopping"].includes(job.status)) || task?.status === "running";

  useEffect(() => {
    if (phase !== "restarting") return;
    let down = false;
    const started = Date.now();
    const timer = setInterval(() => {
      fetch("/api/health")
        .then((r) => {
          // back after it went away (or after a few seconds, if the restart was too quick to notice)
          if (r.ok && (down || Date.now() - started > 4000)) window.location.reload();
        })
        .catch(() => {
          down = true;
        });
      if (Date.now() - started > 60_000) {
        clearInterval(timer);
        setPhase("failed");
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [phase]);

  const restart = () => {
    setError(null);
    api("/api/system/restart", { method: "POST" }).then(
      () => setPhase("restarting"),
      (e) => (setError(errorMessage(t, e)), setPhase("idle")),
    );
  };

  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("restart.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("restart.hint")}</p>
      {busy && <p className="text-warn wrap-anywhere">{t("restart.busy")}</p>}
      {phase === "idle" && (
        <Button className="justify-self-start" disabled={busy} onClick={() => setPhase("confirm")}>
          {t("restart.button")}
        </Button>
      )}
      {phase === "confirm" && (
        <div role="alertdialog" aria-label={t("restart.title")} className="flex flex-wrap items-center gap-2">
          <span className="wrap-anywhere">{t("restart.confirm")}</span>
          <Button size="sm" variant="primary" onClick={restart}>
            {t("restart.yes")}
          </Button>
          <Button size="sm" onClick={() => setPhase("idle")}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      {phase === "restarting" && (
        <p role="status" className="wrap-anywhere">
          {t("restart.waiting")}
        </p>
      )}
      {phase === "failed" && <p className="text-rec wrap-anywhere">{t("restart.failed")}</p>}
      {error && <p className="text-rec wrap-anywhere">{error}</p>}
    </Card>
  );
}
