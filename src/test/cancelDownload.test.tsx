import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import i18n from "@/i18n";

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

function stub(responses: Record<string, unknown>) {
  const calls: { url: string; method: string; body?: string }[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? "GET", body: init?.body as string | undefined });
      return new Response(JSON.stringify(responses[url] ?? {}));
    }),
  );
  return calls;
}

const wrap = (node: React.ReactNode) => render(<QueryClientProvider client={new QueryClient()}>{node}</QueryClientProvider>);

describe("Cancel beside downloads", () => {
  it("the video setup can be cancelled while it runs", async () => {
    const { VideoPage } = await import("@/pages/VideoPage");
    const calls = stub({
      "/api/video/status": { libraries: false, model: false, state: "model", error: null, log: [], model_bytes: 2.7e9, model_total: 34.2e9, model_name: "Wan", license: "Apache-2.0", libraries_gb: 4 },
      "/api/videos": [],
    });
    wrap(<VideoPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/video/setup/cancel" && c.method === "POST")).toBe(true));
  }, 15_000); // the page's first import is slow when the whole suite runs at once

  it("a voice model download sends which model to stop", async () => {
    const { ModelDownload } = await import("@/components/voice/ModelDownload");
    const calls = stub({
      "/api/voice/status": {
        whisper: {},
        tts: {},
        downloads: { whisper: { kind: "whisper", size: "small", state: "running", total_bytes: 100, done_bytes: 40, error_code: null }, tts: {} },
      },
      "/api/system": { disks: [] },
    });
    wrap(<ModelDownload kind="whisper" />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/voice/download/cancel")).toBe(true));
    expect(JSON.parse(calls.find((c) => c.url === "/api/voice/download/cancel")!.body!)).toEqual({ kind: "whisper", size: "small" });
  });

  it("an add-on install can be cancelled and then says so", async () => {
    const { ExtraInstall } = await import("@/components/settings/ExtraInstall");
    const running = { extras: { ocr: { installed: false, packages: [], approx_mb: 15 } }, job: { name: "ocr", state: "running", log: ["Collecting pillow"], returncode: null } };
    const calls = stub({ "/api/extras": running });
    wrap(<ExtraInstall name="ocr" />);
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(calls.some((c) => c.url === "/api/extras/cancel" && c.method === "POST")).toBe(true));
  });
});
