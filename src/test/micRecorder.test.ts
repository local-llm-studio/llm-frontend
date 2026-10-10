import { afterEach, describe, expect, it, vi } from "vitest";
import { MicRecorder } from "@/lib/wavRecorder";

// A fake Web Audio graph that records what is connected to what.
function fakeAudio(state: "running" | "suspended") {
  const edges: [string, string][] = [];
  const node = (name: string) => ({
    name,
    connect(to: { name: string }) {
      edges.push([name, to.name]);
      return to;
    },
    disconnect() {},
  });
  const resume = vi.fn(async () => {});
  class Ctx {
    state = state;
    sampleRate = 48000;
    destination = node("destination");
    audioWorklet = { addModule: vi.fn(async () => {}) };
    resume = resume;
    createGain() {
      return { ...node("gain"), gain: { value: 1 } };
    }
    createMediaStreamSource() {
      return node("mic");
    }
    close = async () => {};
  }
  class Worklet {
    name = "tap";
    port = { onmessage: null as ((e: { data: Float32Array }) => void) | null };
    connect(to: { name: string }) {
      edges.push(["tap", to.name]);
      return to;
    }
    disconnect() {}
  }
  const track = { label: "USB Mic", getSettings: () => ({ sampleRate: 48000, channelCount: 1, echoCancellation: false }), addEventListener() {}, stop() {} };
  vi.stubGlobal("AudioContext", Ctx);
  vi.stubGlobal("AudioWorkletNode", Worklet);
  vi.stubGlobal("navigator", {
    mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }), addEventListener() {}, removeEventListener() {} },
  });
  return { edges, resume };
}

afterEach(() => vi.unstubAllGlobals());

describe("MicRecorder", () => {
  it("routes the tap to the output (muted), or the browser never runs it and nothing is recorded", async () => {
    const { edges, resume } = fakeAudio("suspended");
    const rec = new MicRecorder();
    const info = await rec.open(null);
    expect(edges).toEqual([
      ["mic", "tap"],
      ["tap", "gain"],
      ["gain", "destination"],
    ]);
    expect(resume).toHaveBeenCalled(); // a suspended context is started
    expect(info.applied).toMatchObject({ echoCancellation: false, sampleRate: 48000 });
    expect(rec.stop()).toBeNull(); // nothing captured: no WAV, the page says so
    rec.close();
  });

  it("collects samples only while recording and returns a WAV", async () => {
    fakeAudio("running");
    const rec = new MicRecorder();
    const levels: number[] = [];
    rec.listen((db) => levels.push(db), () => {});
    await rec.open(null);
    const port = (rec as unknown as { node: { port: { onmessage: (e: { data: Float32Array }) => void } } }).node.port;
    port.onmessage({ data: new Float32Array([0.5]) }); // before Record: level only
    rec.start();
    port.onmessage({ data: new Float32Array([0.25, -0.25]) });
    const wav = rec.stop();
    expect(levels.length).toBe(2);
    expect(wav?.size).toBe(44 + 2 * 2); // header + two 16-bit samples
    rec.close();
  });
});
