import type { TFunction } from "i18next";
import type { SystemInfo } from "@/api/system";
import { formatGB, formatNumber } from "./format";

/** One line per component, used by the System card and its "Copy specs" button. */
export function specLines(t: TFunction, sys: SystemInfo, lang: string): { label: string; value: string; share?: number }[] {
  const na = (reason: string) => `${t("common.notAvailable")} (${t(`system.reasons.${reason}`, { defaultValue: reason })})`;
  const gb = (b: number) => formatGB(b, lang);
  const { cpu, ram, gpu } = sys;

  const lines: { label: string; value: string; share?: number }[] = [
    {
      label: t("system.cpu"),
      share: cpu.status === "ok" ? cpu.usage_percent / 100 : undefined,
      value:
        cpu.status === "ok"
          ? [
              cpu.name ?? t("system.unknownName"),
              cpu.cores != null && cpu.threads != null ? t("system.coresThreads", { cores: cpu.cores, threads: cpu.threads }) : null,
              t("system.inUse", { percent: formatNumber(cpu.usage_percent, lang, 0) }),
            ]
              .filter(Boolean)
              .join(" · ")
          : na(cpu.reason),
    },
    {
      label: t("system.memory"),
      share: ram.status === "ok" && ram.total_bytes ? ram.used_bytes / ram.total_bytes : undefined,
      value: ram.status === "ok" ? t("system.usedOfGB", { used: gb(ram.used_bytes), total: gb(ram.total_bytes) }) : na(ram.reason),
    },
    {
      label: t("system.graphics"),
      share: gpu.status === "ok" && gpu.vram_total_bytes ? gpu.vram_used_bytes / gpu.vram_total_bytes : undefined,
      value:
        gpu.status === "ok"
          ? [
              gpu.name,
              t("system.vramOf", { used: gb(gpu.vram_used_bytes), total: gb(gpu.vram_total_bytes) }),
              gpu.utilization_percent != null ? t("system.inUse", { percent: gpu.utilization_percent }) : null,
              gpu.temperature_c != null ? t("system.temperature", { value: gpu.temperature_c }) : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : na(gpu.reason),
    },
  ];
  for (const d of sys.disks) {
    lines.push({
      label: t(`system.disk.${d.label}`, { defaultValue: d.label }),
      share: d.status === "ok" && d.total_bytes ? 1 - d.free_bytes / d.total_bytes : undefined,
      value:
        d.status === "ok"
          ? t("system.diskFree", { drive: d.drive, free: gb(d.free_bytes), total: gb(d.total_bytes) })
          : na(d.reason),
    });
  }
  return lines;
}

export function specsText(t: TFunction, sys: SystemInfo, lang: string): string {
  return specLines(t, sys, lang)
    .map((l) => `${l.label}: ${l.value}`)
    .join("\n");
}
