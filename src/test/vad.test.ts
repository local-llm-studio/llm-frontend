import { afterEach, describe, expect, it, vi } from "vitest";
import { SilenceDetector } from "@/lib/vad";

let level = 0;

class FakeAnalyser {
  fftSize = 2048;
  getFloatTimeDomainData(buf: Float32Array) {
    buf.fill(level);
  }
}

class FakeAudioContext {
  createMediaStreamSource() {
    return { connect: () => {} };
  }
  createAnalyser() {
    return new FakeAnalyser();
  }
  createBiquadFilter() {
    return { type: "", frequency: { value: 0 }, connect: () => {} };
  }
  close() {
    return Promise.resolve();
  }
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SilenceDetector", () => {
  it("reports speech, then silence after the configured pause, once per utterance", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSpeechStart = vi.fn();
    const onSilence = vi.fn();
    const d = new SilenceDetector({} as MediaStream, 3000, { onSpeechStart, onSilence });
    level = 0.002; // background noise while calibrating
    d.start();
    vi.advanceTimersByTime(400);
    expect(onSpeechStart).not.toHaveBeenCalled();

    level = 0.2; // talking
    vi.advanceTimersByTime(1000);
    expect(onSpeechStart).toHaveBeenCalledOnce();
    expect(d.heardSpeech).toBe(true);

    level = 0.002; // quiet
    vi.advanceTimersByTime(2900);
    expect(onSilence).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(onSilence).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(5000);
    expect(onSilence).toHaveBeenCalledOnce(); // not repeated without new speech
    d.stop();
  });

  it("ignores quiet background noise", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSilence = vi.fn();
    const d = new SilenceDetector({} as MediaStream, 1200, { onSilence });
    level = 0.01;
    d.start();
    vi.advanceTimersByTime(5000);
    expect(d.heardSpeech).toBe(false);
    expect(onSilence).not.toHaveBeenCalled();
    d.stop();
  });

  it("a click while the mic opens does not make normal speech too quiet to count", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSpeechStart = vi.fn();
    const levels: number[] = [];
    const d = new SilenceDetector({} as MediaStream, 1200, {
      onSpeechStart,
      onSilence: vi.fn(),
      onLevel: (_level, threshold) => levels.push(threshold),
    });
    level = 0.3; // mouse click picked up by the mic
    d.start();
    vi.advanceTimersByTime(60);
    level = 0.002; // quiet room
    vi.advanceTimersByTime(2000);
    level = 0.03; // quiet speech from a laptop mic
    vi.advanceTimersByTime(300);
    expect(onSpeechStart).toHaveBeenCalledOnce();
    expect(Math.max(...levels)).toBeLessThanOrEqual(0.04); // threshold is capped
    d.stop();
  });

  it("detects the pause after speech in a room that is never quiet", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSpeechStart = vi.fn();
    const onSilence = vi.fn();
    const d = new SilenceDetector({} as MediaStream, 1200, { onSpeechStart, onSilence });
    level = 0.06; // loud fan, far above the old fixed threshold
    d.start();
    vi.advanceTimersByTime(4000);
    expect(onSpeechStart).not.toHaveBeenCalled();
    level = 0.3; // talking over the fan
    vi.advanceTimersByTime(2000);
    expect(onSpeechStart).toHaveBeenCalledOnce();
    level = 0.06; // stopped talking; the fan is still on
    vi.advanceTimersByTime(1300);
    expect(onSilence).toHaveBeenCalledOnce();
    d.stop();
  });

  it("cuts an utterance that never ends", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSilence = vi.fn();
    const d = new SilenceDetector({} as MediaStream, 1200, { onSilence }, 5000);
    level = 0.002;
    d.start();
    vi.advanceTimersByTime(500);
    level = 0.3; // e.g. music that keeps going
    vi.advanceTimersByTime(5100);
    expect(onSilence).toHaveBeenCalledOnce();
    d.stop();
  });

  it("a short click or tap does not count as speech", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const onSpeechStart = vi.fn();
    const d = new SilenceDetector({} as MediaStream, 1200, { onSpeechStart, onSilence: vi.fn() });
    level = 0.002;
    d.start();
    vi.advanceTimersByTime(1000);
    level = 0.4; // keyboard tap, 100 ms
    vi.advanceTimersByTime(100);
    level = 0.002;
    vi.advanceTimersByTime(1000);
    expect(onSpeechStart).not.toHaveBeenCalled();
    level = 0.2; // real speech
    vi.advanceTimersByTime(400);
    expect(onSpeechStart).toHaveBeenCalledOnce();
    d.stop();
  });

  it("sensitivity decides whether soft sound counts", () => {
    vi.useFakeTimers();
    vi.stubGlobal("AudioContext", FakeAudioContext);
    const heard: Record<string, boolean> = {};
    for (const s of ["low", "medium", "high"] as const) {
      const d = new SilenceDetector({} as MediaStream, 1200, { onSilence: vi.fn() }, undefined, s);
      level = 0.001;
      d.start();
      vi.advanceTimersByTime(1000);
      level = 0.015; // soft voice far from the mic
      vi.advanceTimersByTime(500);
      heard[s] = d.heardSpeech;
      d.stop();
    }
    expect(heard).toEqual({ low: false, medium: true, high: true });
  });
});
