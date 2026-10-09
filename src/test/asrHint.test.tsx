import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice, VoiceTake } from "@/api/voices";
import { TakeList } from "@/components/voicestudio/TakeList";
import i18n from "@/i18n";
import { charDiff } from "@/lib/charDiff";

const VOICE = { id: "v1", languages: ["lo"], consent_ok: true } as Voice;
const TAKE: VoiceTake = {
  id: "t1", session_id: "s1", language: "lo", text: "ສະບາຍດີ", audio_path: "recordings/t1.wav", duration_ms: 2000,
  sample_rate: 48000, quality: { warnings: [] }, review_status: "unreviewed", created_at: "",
};
const HINTED = { ...TAKE, quality: { warnings: [], asr_hint: { text: "ສະບາຍ", model: "large-v3", language_setting: "lo", detected_language: "lo", device: "cpu", at: "" } } };

type Call = { url: string; method: string };

function stub(hintOn: boolean, take: VoiceTake = TAKE) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url === "/api/settings") return json({ data_dir: "", values: { "voices.asr_hint.lo": hintOn, "voices.asr_hint.th": true, "voices.asr_hint.en": true } });
      if (url.endsWith("/asr-hint")) return json(HINTED);
      return json({ items: [take] });
    }),
  );
  return calls;
}

function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <TakeList voice={VOICE} onRepeat={() => {}} />
    </QueryClientProvider>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("character diff", () => {
  it("marks what is missing and what is extra, Lao included", () => {
    expect(charDiff("abc", "abc")).toEqual([{ text: "abc", kind: "same" }]);
    expect(charDiff("ສະບາຍດີ", "ສະບາຍ")).toEqual([{ text: "ສະບາຍ", kind: "same" }, { text: "ດີ", kind: "missing" }]);
    expect(charDiff("ab", "axb")).toEqual([{ text: "a", kind: "same" }, { text: "x", kind: "extra" }, { text: "b", kind: "same" }]);
    expect(charDiff("x".repeat(700), "x")).toBeNull();
  });
});

describe("speech recognition hint", () => {
  it("is only asked for, never applied: no change to the take's text or status", async () => {
    const calls = stub(true);
    renderIt();
    fireEvent.click(await screen.findByRole("button", { name: "Speech recognition hint" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/asr-hint") && c.method === "POST")).toBe(true));
    expect(calls.some((c) => c.method === "PATCH")).toBe(false);
  });

  it("shows the heard text with differences marked, the model and language used, labelled a hint", async () => {
    stub(true, HINTED);
    renderIt();
    expect(await screen.findByText("Hint only: what speech recognition heard")).toBeInTheDocument();
    expect(screen.getByTitle("In the transcript, but not heard")).toHaveTextContent("ດີ");
    expect(screen.getByText(/Whisper large-v3, language set to lo/)).toBeInTheDocument();
  });

  it("is not offered for a language where it is turned off", async () => {
    stub(false);
    renderIt();
    await screen.findByText("ສະບາຍດີ");
    expect(screen.queryByRole("button", { name: "Speech recognition hint" })).toBeNull();
  });
});
