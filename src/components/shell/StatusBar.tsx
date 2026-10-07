import { useTranslation } from "react-i18next";
import { useHealth, useSettings } from "@/api/settings";
import { cn } from "@/lib/utils";

// Phase 1 step 1 shows app-server health and the auto-save state. Provider connection and
// loaded model arrive with the provider layer; VRAM/RAM/voice arrive in Phase 2.
export function StatusBar() {
  const { t } = useTranslation();
  const health = useHealth();
  const settings = useSettings();
  const saveFiles = settings.data?.values["storage.save_to_files"];

  const backend = health.isPending ? "checking" : health.isSuccess ? "ok" : "down";
  return (
    <footer
      aria-label={t("status.label")}
      className="col-span-full flex items-center gap-[18px] overflow-hidden bg-rail px-3.5 text-xs whitespace-nowrap text-rail-ink"
    >
      <span role="status">
        <i
          aria-hidden
          className={cn(
            "mr-1.5 inline-block size-2 rounded-full",
            backend === "ok" ? "bg-status-dot" : backend === "down" ? "bg-rec" : "bg-rail-ink",
          )}
        />
        {backend === "ok" ? t("status.backendOk") : backend === "down" ? t("status.backendDown") : t("status.checking")}
      </span>
      {saveFiles !== undefined && <span>{saveFiles ? t("status.autosaveFiles") : t("status.autosaveDb")}</span>}
    </footer>
  );
}
