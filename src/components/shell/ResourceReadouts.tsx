import { useTranslation } from "react-i18next";
import { useSystem } from "@/api/system";
import { formatGB } from "@/lib/format";

function Bar({ used, total, label }: { used: number; total: number; label: string }) {
  return (
    <span
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={used}
      className="mx-1.5 inline-block h-2 w-[90px] overflow-hidden rounded-full bg-status-bar align-middle"
    >
      <i className="block h-full bg-status-fill" style={{ width: `${Math.min(100, (used / total) * 100)}%` }} />
    </span>
  );
}

/** Status bar part: voice device (Chat mode only), VRAM and RAM in use. Values the backend cannot read show "Not available". */
export function ResourceReadouts({ voice: showVoice = true }: { voice?: boolean }) {
  const { t, i18n } = useTranslation();
  const sys = useSystem().data;
  if (!sys) return null;
  const na = t("common.notAvailable");
  const gb = (b: number) => formatGB(b, i18n.language);
  const { gpu, ram, voice } = sys;
  const voiceText =
    voice.status === "ok" && voice.loaded
      ? voice.device === "cuda"
        ? t("voice.gpu")
        : t("voice.cpu")
      : t("voice.notLoaded");

  return (
    <>
      {showVoice && <span>{t("status.voice", { device: voiceText })}</span>}
      <span title={gpu.status === "unavailable" ? t(`system.reasons.${gpu.reason}`, { defaultValue: gpu.reason }) : undefined}>
        {t("status.vram")}
        {gpu.status === "ok" ? (
          <>
            <Bar used={gpu.vram_used_bytes} total={gpu.vram_total_bytes} label={t("status.vram")} />
            {t("status.usedOf", { used: gb(gpu.vram_used_bytes), total: gb(gpu.vram_total_bytes) })}
          </>
        ) : (
          ` ${na}`
        )}
      </span>
      <span>
        {t("status.ram")}{" "}
        {ram.status === "ok" ? t("status.usedOf", { used: gb(ram.used_bytes), total: gb(ram.total_bytes) }) : na}
      </span>
    </>
  );
}
