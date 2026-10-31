import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { Voice, VoiceTake } from "@/api/voices";
import i18n from "@/i18n";
import { REQUESTED, appliedOf, encodeWav16, peakDb, processingNotOff } from "@/lib/wavRecorder";

// a fake microphone: the real one needs a browser with audio devices
const mic = vi.hoisted(() => ({
  applied: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } as Record<string, unknown>,
  level: (() => {}) as (db: number) => void,
  device: () => {},
  started: 0,
}));
vi.mock("@/lib/wavRecorder", async (orig) => {
  const real = await orig<typeof import("@/lib/wavRecorder")>();
  class MicRecorder {
    async open() {
      return { label: "USB Mic", deviceId: "d1", rate: 48000, channels: 1, requested: { ...real.REQUESTED }, applied: { ...mic.applied, sampleRate: 48000 } };
    }
    listen(level: (db: number) => void, device: () => void) {
      mic.level = level;
      mic.device = device;
      return () => {};
    }
    start() {
      mic.started++;
    }
    stop() {
      return real.encodeWav16(new Float32Array([0, 0.5, -0.5]), 48000);
    }
    close() {}
  }
  return { ...real, MicRecorder, audioInputs: async () => [{ deviceId: "d1", label: "USB Mic" }] };
});

const { VoiceRecorder } = await import("@/components/voicestudio/VoiceRecorder");

const VOICE: Voice = {
  id: "abcdef123456", name: "Mine", icon: "", speaker_name: "Tom", languages: ["lo", "th"],
  consent: { kind: "own", speaker_name: "Tom", confirmed_at: "2026-10-10T01:00:00+00:00" }, consent_ok: true,
  status: "recording", folder: "E:/v/abcdef123456", takes: { unreviewed: 1, accepted: 0, rejected: 0 }, accepted_ms: 0,
  sessions: 1, created_at: "", updated_at: "",
};
const TAKE: VoiceTake = {
  id: "t1", session_id: "s1", language: "lo", text: "ສະບາຍດີ", audio_path: "recordings/t1.wav", duration_ms: 2800,
  sample_rate: 48000, quality: { warnings: ["CLIPPED"], peak_dbfs: 0, noise_floor_dbfs: -62.1, leading_silence_s: 0.6, trailing_silence_s: 0.5 },
  review_status: "unreviewed", created_at: "",
};

type Call = { url: string; method: string; body: unknown };

function stub(differences: unknown[] = []) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = typeof init?.body === "string" ? JSON.parse(init.body) : (init?.body ?? null);
      calls.push({ url, method, body });
      const json = (d: unknown) => new Response(JSON.stringify(d));
      if (url.endsWith("/sessions") && method === "POST") return json({ id: "s2", ...(body as object), differences });
      if (url.endsWith("/sessions")) return json({ items: [] });
      if (url.endsWith("/takes")) return json({ items: [TAKE] });
      if (url.includes("/takes?")) return json({ ...TAKE, id: "t2" });
      return json(TAKE);
    }),
  );
  return calls;
}

function renderIt() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <VoiceRecorder voice={VOICE} />
    </QueryClientProvider>,
  );
}

async function startSession() {
  vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia: async () => ({ getTracks: () => [] }) } });
  fireEvent.click(screen.getByRole("button", { name: "Choose a microphone" }));
  await screen.findByRole("combobox", { name: "Microphone" });
  fireEvent.click(screen.getByRole("button", { name: "Start session" }));
  await screen.findByText("Recording with USB Mic");
}

beforeAll(async () => {
  await i18n.changeLanguage("en");
});
afterEach(() => {
  vi.unstubAllGlobals();
  mic.applied = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
});

describe("WAV recorder helpers", () => {
  it("asks for every processing off, and finds what the browser kept on", () => {
    expect(REQUESTED).toMatchObject({ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 });
    const applied = appliedOf({ echoCancellation: false, noiseSuppression: true, deviceId: "secret", sampleRate: 48000 } as MediaTrackSettings);
    expect(applied).toEqual({ echoCancellation: false, noiseSuppression: true, sampleRate: 48000 });
    expect(processingNotOff(applied)).toEqual(["noiseSuppression", "autoGainControl"]);
  });

  it("writes a 16-bit PCM mono WAV at the given rate", async () => {
    const wav = encodeWav16(new Float32Array([0, 1, -1, 2]), 44100);
    const v = new DataView(await wav.arrayBuffer());
    const text = (o: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(o + i)));
    expect([text(0), text(8), text(36)]).toEqual(["RIFF", "WAVE", "data"]);
    expect([v.getUint16(20, true), v.getUint16(22, true), v.getUint32(24, true), v.getUint16(34, true)]).toEqual([1, 1, 44100, 16]);
    expect([v.getInt16(46, true), v.getInt16(48, true), v.getInt16(50, true)]).toEqual([32767, -32767, 32767]); // clamped
    expect(peakDb(new Float32Array([0.5]))).toBeCloseTo(-6.02, 1);
  });
});

describe("Recording", () => {
  it("a session stores the requested and applied settings; a take is uploaded as WAV with its text", async () => {
    const calls = stub();
    renderIt();
    await startSession();
    const post = calls.find((c) => c.url.endsWith("/sessions") && c.method === "POST")!;
    expect(post.body).toMatchObject({ device_label: "USB Mic", sample_rate: 48000, requested: { autoGainControl: false }, applied: { autoGainControl: false } });
    expect(screen.queryByRole("alert")).toBeNull();
    const record = screen.getByRole("button", { name: "Record" });
    expect(record).toBeDisabled(); // a sentence is needed first
    fireEvent.change(screen.getByRole("textbox", { name: "Sentence to read (the transcript)" }), { target: { value: "ສະບາຍດີ ທຸກຄົນ" } });
    fireEvent.click(record);
    expect(mic.started).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));
    await waitFor(() => expect(calls.some((c) => c.url.includes("/takes?"))).toBe(true));
    const upload = calls.find((c) => c.url.includes("/takes?"))!;
    const params = new URL(upload.url, "http://x").searchParams;
    expect([params.get("session_id"), params.get("language"), params.get("text")]).toEqual(["s2", "lo", "ສະບາຍດີ ທຸກຄົນ"]);
    expect(upload.body).toBeInstanceOf(Blob);
  });

  it("warns when processing stayed on, when the session differs, on clipping and on a device change", async () => {
    mic.applied = { echoCancellation: false, noiseSuppression: false, autoGainControl: true };
    stub([{ field: "device_label", before: ["Laptop mic"], now: "USB Mic" }]);
    renderIt();
    await startSession();
    expect(await screen.findByText(/The browser did not turn off: Automatic gain/)).toBeInTheDocument();
    expect(await screen.findByText(/differs from earlier ones/)).toBeInTheDocument();
    expect(await screen.findByText(/Laptop mic → USB Mic/)).toBeInTheDocument();
    act(() => mic.level(-0.5));
    expect(screen.getByText(/Too loud: the sound clipped/)).toBeInTheDocument();
    act(() => mic.device());
    expect(screen.getByText(/The microphones changed during this session/)).toBeInTheDocument();
  });

  it("takes: flagged problems, accept, and Record again fills the sentence", async () => {
    const calls = stub();
    renderIt();
    expect(await screen.findByText("Clipped")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && (c.body as { review_status?: string }).review_status === "accepted")).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: "Trim silence" }));
    await waitFor(() => expect(calls.some((c) => c.method === "PATCH" && (c.body as { trim_start_ms?: number }).trim_start_ms === 400)).toBe(true));
    await startSession();
    fireEvent.click(screen.getByRole("button", { name: "Record again" }));
    expect(screen.getByRole("textbox", { name: "Sentence to read (the transcript)" })).toHaveValue("ສະບາຍດີ");
  });
});
