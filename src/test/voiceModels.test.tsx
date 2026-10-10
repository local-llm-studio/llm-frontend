import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice, VoiceEvalInfo, VoiceModelInfo } from "@/api/voices";
import { SpeakerChoice } from "@/components/settings/SpeakerChoice";
import { ListeningTest } from "@/components/voicestudio/ListeningTest";
import { VoiceModels } from "@/components/voicestudio/VoiceModels";
import i18n from "@/i18n";

const VOICE = { id: "v1", name: "ສຽງກູເອງ", languages: ["lo"], consent_ok: true, status: "recording" } as Voice;
const MODEL: VoiceModelInfo = {
  id: "m1", voice_id: "v1", engine: "omnivoice", kind: "reference", artifact_path: "models/m1/reference.wav", sha256: "x",
  license_note: "CC-BY-NC", measured: { reference_seconds: 2.8, language: "lo", warnings: ["REF_TOO_SHORT"] }, approved: false, created_at: "2026-10-10T01:00:00",
};
const OPEN: VoiceEvalInfo = {
  id: "e1", model_id: "m1", status: "open", seed: 7, script: "s1", raters: [], summary: null, created_at: "2026-10-10T01:00:00",
  items: [{ item: "A001", text: "ຂອບໃຈ" }, { item: "A002", text: "ຂອບໃຈ" }],
};
const FINISHED: VoiceEvalInfo = {
  ...OPEN, status: "finished", raters: ["Noy"],
  items: [{ item: "A001", text: "ຂອບໃຈ", label: "voice" }, { item: "A002", text: "ຂອບໃຈ", label: "current" }],
  summary: {
    items_in_session: 2, raters: ["Noy"], note: "",
    engines: {
      voice: { ratings: 1, items_rated: 1, raters: ["Noy"], scores: { naturalness: { mean: 4, n: 1 } }, with_dropped_or_added_words: 0, with_tone_errors: 1 },
      current: { ratings: 1, items_rated: 1, raters: ["Noy"], scores: { naturalness: { mean: 2, n: 1 } }, with_dropped_or_added_words: 0, with_tone_errors: 0 },
    },
    agreement: { naturalness: { exact_percent: null, pairs: 0 } },
  },
};

type Call = { url: string; method: string; body: unknown };

function stub(routes: Record<string, unknown>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      calls.push({ url, method, body: typeof init?.body === "string" ? JSON.parse(init.body) : null });
      const key = Object.keys(routes).find((k) => k === `${method} ${url}` || k === url);
      if (key === undefined) return new Response(JSON.stringify({}));
      const value = routes[key];
      if (value instanceof Response) return value;
      return new Response(JSON.stringify(value));
    }),
  );
  return calls;
}

function renderIt(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => vi.unstubAllGlobals());

describe("Voice made from recordings", () => {
  it("is made from an accepted take, says when the engine is missing, and flags a short reference", async () => {
    const calls = stub({
      "/api/voices/engines": { omnivoice: { installed: false, parts: {}, loaded: false, license_note: "CC-BY-NC", ref_min_s: 3, ref_max_s: 10 }, sebridge: { installed: true, parts: {}, loaded: false, license_note: "other", ref_min_s: null, ref_max_s: null } },
      "/api/voices/v1/models": { items: [MODEL] },
      "/api/voices/v1/takes": { items: [{ id: "t1", review_status: "accepted", duration_ms: 2800, text: "ສະບາຍດີ", language: "lo" }, { id: "t2", review_status: "rejected", duration_ms: 5000, text: "x", language: "lo" }] },
    });
    renderIt(<VoiceModels voice={VOICE} />);
    expect(await screen.findByText(/Not installed yet/)).toBeInTheDocument();
    const takes = screen.getByRole("combobox", { name: "Reference take" });
    await waitFor(() => expect(within(takes).getAllByRole("option")).toHaveLength(2)); // only the accepted one
    fireEvent.change(takes, { target: { value: "t1" } });
    expect(screen.getByText(/asks for a reference of 3-10 s/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Make the voice" }));
    await waitFor(() => expect(calls.find((c) => c.method === "POST")?.body).toEqual({ engine: "omnivoice", take_id: "t1" }));
    expect(screen.getByText("Reference shorter than the engine asks")).toBeInTheDocument();
    expect(screen.getByText("Not tested yet")).toBeInTheDocument();
  });
});

describe("Listening test", () => {
  it("hides which voice spoke, saves one listener's scores, then finishes", async () => {
    const calls = stub({
      "/api/voices/v1/models": { items: [MODEL] },
      "/api/voices/v1/scripts": { items: [{ name: "s1", title: "ປະໂຫຍກທົດສອບ", approved: true, language: "lo", stats: {} }] },
      "/api/voices/v1/evals": { items: [{ ...OPEN, raters: ["Noy"] }] },
    });
    renderIt(<ListeningTest voice={VOICE} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open" }));
    expect(screen.queryByText("Current Lao voice")).toBeNull(); // labels hidden while open
    fireEvent.change(screen.getByRole("textbox", { name: "Listener's name" }), { target: { value: "Kham" } });
    fireEvent.change(screen.getByRole("combobox", { name: "A001 Natural" }), { target: { value: "4" } });
    fireEvent.click(screen.getByRole("button", { name: "Save this listener's scores" }));
    await waitFor(() => expect(calls.find((c) => c.url.endsWith("/ratings"))?.body).toEqual({ rater: "Kham", ratings: [{ item: "A001", naturalness: 4 }] }));
    fireEvent.click(screen.getByRole("button", { name: "Finish and show the names" }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith("/e1/finish"))).toBe(true));
  });

  it("after finishing: the names, the means with n, a small-sample warning, and approve", async () => {
    const calls = stub({ "/api/voices/v1/evals": { items: [FINISHED] }, "/api/voices/v1/models": { items: [MODEL] } });
    renderIt(<ListeningTest voice={VOICE} />);
    fireEvent.click(await screen.findByRole("button", { name: "Open" }));
    expect(screen.getAllByText("Current Lao voice").length).toBeGreaterThan(0);
    expect(screen.getByText(/prove little/)).toBeInTheDocument();
    expect(screen.getByText(/words 0, tones 1/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Approve: the app may read with this voice" }));
    await waitFor(() => expect(calls.find((c) => c.url.endsWith("/decide"))?.body).toEqual({ approve: true }));
  });
});

describe("Settings: voice that reads each language", () => {
  it("offers only ready voices for the language and saves the choice", async () => {
    const calls = stub({
      "/api/settings": { data_dir: "", values: { "voice.speaker.lo": "", "voice.speaker.th": "", "voice.speaker.en": "" } },
      "/api/voices/speakers": { items: [{ model_id: "a".repeat(32), voice_id: "v1", voice_name: "ສຽງກູເອງ", engine: "omnivoice", language: "lo" }] },
    });
    renderIt(<SpeakerChoice />);
    const lao = await screen.findByRole("combobox", { name: "Voice for Lao" });
    await waitFor(() => expect(within(lao).getAllByRole("option").map((o) => o.textContent)).toEqual(["Current Lao voice (MMS-TTS)", "ສຽງກູເອງ · OmniVoice"]));
    expect(within(screen.getByRole("combobox", { name: "Voice for Thai" })).getAllByRole("option")).toHaveLength(1);
    fireEvent.change(lao, { target: { value: "a".repeat(32) } });
    await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ "voice.speaker.lo": "a".repeat(32) }));
  });
});
