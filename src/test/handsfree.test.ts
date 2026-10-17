import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A fake voice detector: the test decides when speech starts.
const detectors: { events: { onSpeechStart?: () => void }; heardSpeech: boolean }[] = [];
vi.mock("@/lib/vad", () => ({
  SilenceDetector: class {
    events: { onSpeechStart?: () => void };
    heardSpeech = false;
    constructor(_stream: unknown, _ms: number, events: { onSpeechStart?: () => void }) {
      this.events = events;
      detectors.push(this);
    }
    start() {}
    stop() {}
    reset() {
      this.heardSpeech = false;
    }
  },
}));

const { useVoice } = await import("@/stores/voice");

class FakeRecorder {
  state = "inactive";
  mimeType = "audio/webm";
  onstop: (() => void) | null = null;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.onstop?.();
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval", "setTimeout", "clearTimeout", "performance", "Date"] });
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  vi.stubGlobal("navigator", {
    ...navigator,
    mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop() {} }] })) },
  });
  detectors.length = 0;
});
afterEach(() => {
  useVoice.getState().stopMic();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const opts = (o = {}) => ({ mode: "always" as const, lang: "auto", onText: vi.fn(), isBusy: () => false, ...o });

describe("hands-free", () => {
  it("turns itself off after the idle time without speech", async () => {
    await useVoice.getState().toggleMic(opts({ idleMinutes: 5 }));
    expect(useVoice.getState().mic).toBe("listening");
    vi.advanceTimersByTime(4 * 60_000);
    detectors[0].events.onSpeechStart?.(); // speech resets the clock
    vi.advanceTimersByTime(4 * 60_000);
    expect(useVoice.getState().mic).not.toBe("idle");
    vi.advanceTimersByTime(2 * 60_000);
    expect(useVoice.getState()).toMatchObject({ mic: "idle", idleStopped: 5, handsFreeStopped: true });
  });

  it("stays on with 'never'", async () => {
    await useVoice.getState().toggleMic(opts({ idleMinutes: 0 }));
    vi.advanceTimersByTime(60 * 60_000);
    expect(useVoice.getState().mic).toBe("listening");
  });

  it("barge-in: speech during read-aloud stops the reading only when it is switched on", async () => {
    await useVoice.getState().toggleMic(opts({ bargeIn: false }));
    useVoice.setState({ speaking: true });
    detectors[0].events.onSpeechStart?.();
    expect(useVoice.getState().speaking).toBe(true);
    useVoice.getState().stopMic();

    vi.stubGlobal("speechSynthesis", { cancel: vi.fn() });
    await useVoice.getState().toggleMic(opts({ bargeIn: true }));
    useVoice.setState({ speaking: true });
    detectors[1].events.onSpeechStart?.();
    expect(useVoice.getState().speaking).toBe(false);
  });
});

describe("starting the mic", () => {
  it("a press while wake listening waits for the microphone is not taken over by it", async () => {
    // getUserMedia resolves only when the test says so
    const waiting: ((s: unknown) => void)[] = [];
    const stops: string[] = [];
    vi.stubGlobal("navigator", {
      ...navigator,
      mediaDevices: {
        getUserMedia: vi.fn(
          () =>
            new Promise((resolve) => {
              const n = waiting.length;
              waiting.push(() => resolve({ getTracks: () => [{ stop: () => stops.push(`s${n}`) }] }));
            }),
        ),
      },
    });
    const press = useVoice.getState().toggleMic(opts({ mode: "press" }));
    // wake listening sees the mic idle meanwhile: it must not start
    const wake = useVoice.getState().toggleMic(opts({ mode: "wake", idleMinutes: 0 }));
    await wake;
    expect(waiting).toHaveLength(1);
    waiting[0](null);
    await press;
    expect(useVoice.getState()).toMatchObject({ mic: "recording", mode: "press" });
    useVoice.getState().stopMic();

    // a wake start still waiting is cancelled by a press: its microphone is closed again
    const wake2 = useVoice.getState().toggleMic(opts({ mode: "wake", idleMinutes: 0 }));
    const press2 = useVoice.getState().toggleMic(opts({ mode: "press" }));
    waiting[1](null);
    waiting[2](null);
    await Promise.all([wake2, press2]);
    expect(stops).toContain("s1");
    expect(useVoice.getState()).toMatchObject({ mic: "recording", mode: "press" });
  });

  it("asking again for the same start while it waits keeps the first (no loop of restarts)", async () => {
    const waiting: (() => void)[] = [];
    const getUserMedia = vi.fn(
      () => new Promise((resolve) => waiting.push(() => resolve({ getTracks: () => [{ stop() {} }] }))),
    );
    vi.stubGlobal("navigator", { ...navigator, mediaDevices: { getUserMedia } });
    const first = useVoice.getState().toggleMic(opts());
    for (let i = 0; i < 5; i++) await useVoice.getState().toggleMic(opts());
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    waiting[0]();
    await first;
    expect(useVoice.getState()).toMatchObject({ mic: "listening", mode: "always" });
  });
});
