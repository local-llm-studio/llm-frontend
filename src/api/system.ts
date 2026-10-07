import { useQuery } from "@tanstack/react-query";
import { api } from "./client";

/** Each reading is either ok with values, or unavailable with a reason code. */
export type Reading<T> = ({ status: "ok" } & T) | { status: "unavailable"; reason: string };

export type CpuInfo = Reading<{ name: string | null; cores: number | null; threads: number | null; usage_percent: number }>;
export type RamInfo = Reading<{ total_bytes: number; used_bytes: number }>;
export type GpuInfo = Reading<{
  name: string;
  vram_total_bytes: number;
  vram_used_bytes: number;
  utilization_percent: number | null;
  temperature_c: number | null;
}>;
export type DiskInfo = { label: string; path: string } & Reading<{ drive: string; total_bytes: number; free_bytes: number }>;
export type VoiceInfo = Reading<{ loaded: boolean; device: "cuda" | "cpu" | null; vram_used_mb: number | null }>;

export interface SystemInfo {
  cpu: CpuInfo;
  ram: RamInfo;
  gpu: GpuInfo;
  disks: DiskInfo[];
  voice: VoiceInfo;
}

/** Polled every ~2 s while a component that shows it is mounted (the backend caches for 2 s). */
export function useSystem(enabled = true) {
  return useQuery({
    queryKey: ["system"],
    queryFn: () => api<SystemInfo>("/api/system"),
    enabled,
    refetchInterval: 2000,
    retry: false,
  });
}
