import { beforeAll, describe, expect, it } from "vitest";
import type { SystemInfo } from "@/api/system";
import i18n from "@/i18n";
import { specsText } from "@/lib/specs";

const sys: SystemInfo = {
  cpu: { status: "ok", name: "Example CPU", cores: 20, threads: 20, usage_percent: 12 },
  ram: { status: "ok", total_bytes: 32 * 1024 ** 3, used_bytes: 18.4 * 1024 ** 3 },
  gpu: { status: "unavailable", reason: "NO_NVIDIA_GPU" },
  disks: [
    { label: "data", path: "C:/data", status: "ok", drive: "C:", total_bytes: 1024 * 1024 ** 3, free_bytes: 412 * 1024 ** 3 },
    { label: "ollama", path: "D:/models", status: "unavailable", reason: "READ_FAILED" },
  ],
  voice: { status: "unavailable", reason: "NOT_LOADED" },
};

beforeAll(async () => {
  await i18n.changeLanguage("en");
});

describe("Copy specs", () => {
  it("summarises the system and says why a value is missing", () => {
    expect(specsText(i18n.t, sys, "en")).toBe(
      [
        "Processor: Example CPU · 20 cores, 20 threads · 12% in use",
        "Memory: 18.4 of 32 GB in use",
        "Graphics: Not available (no NVIDIA GPU or driver found)",
        "Storage (app data): C: 412 GB free of 1,024 GB",
        "Storage (Ollama models): Not available (could not be read)",
      ].join("\n"),
    );
  });
});
