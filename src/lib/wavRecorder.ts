// Voice Studio recorder (VoiceStudio_1.md V3): raw microphone samples to an uncompressed WAV
// (16-bit PCM, mono) at the device's sample rate. Automatic audio processing is requested off and
// what the browser actually applied is read back, because it can refuse.

/** What we ask the browser for: every automatic processing off, one channel. */
export const REQUESTED = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } as const;
export const PROCESSING = ["echoCancellation", "noiseSuppression", "autoGainControl"] as const;
export type Applied = Record<string, boolean | number | string>;

/** The track's settings as plain values (what is stored with the session). */
export function appliedOf(settings: MediaTrackSettings): Applied {
  const out: Applied = {};
  for (const [k, v] of Object.entries(settings)) {
    if (k === "deviceId" || k === "groupId") continue; // identifiers, not settings
    if (typeof v === "boolean" || typeof v === "number" || typeof v === "string") out[k] = v;
  }
  return out;
}

/** Processing that is still on (or not reported) although we asked for it off. */
export function processingNotOff(applied: Applied): string[] {
  return PROCESSING.filter((k) => applied[k] !== false);
}

/** Float samples in [-1, 1] → a WAV file (RIFF, PCM 16-bit, mono). */
export function encodeWav16(samples: Float32Array, rate: number): Blob {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + samples.length * 2, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); // PCM
  v.setUint16(22, 1, true); // mono
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, Math.round(s * 32767), true);
  }
  return new Blob([buf], { type: "audio/wav" });
}

/** Peak of a block in dBFS (-Infinity for silence). */
export function peakDb(block: Float32Array): number {
  let peak = 0;
  for (const s of block) peak = Math.max(peak, Math.abs(s));
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

export interface OpenMic {
  label: string;
  deviceId: string;
  rate: number;
  channels: number;
  requested: Applied;
  applied: Applied;
}

/** One open microphone: records into memory while `recording`, reports the level always. */
export class MicRecorder {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private chunks: Float32Array[] = [];
  private recording = false;
  info: OpenMic | null = null;
  private onLevel: (db: number) => void = () => {};
  private onDeviceChange: () => void = () => {};
  private readonly deviceListener = () => this.onDeviceChange();

  /** Level updates, and a call when the track ends or the device list changes (a microphone was
   * plugged or unplugged). Returns a function that stops them. */
  listen(onLevel: (db: number) => void, onDeviceChange: () => void): () => void {
    this.onLevel = onLevel;
    this.onDeviceChange = onDeviceChange;
    return () => {
      this.onLevel = () => {};
      this.onDeviceChange = () => {};
    };
  }

  async open(deviceId: string | null): Promise<OpenMic> {
    this.close();
    const audio: MediaTrackConstraints = { ...REQUESTED, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) };
    this.stream = await navigator.mediaDevices.getUserMedia({ audio });
    const track = this.stream.getAudioTracks()[0];
    const settings = track.getSettings();
    // the device's own rate when the browser says it; then no resampling happens in between
    this.ctx = settings.sampleRate ? new AudioContext({ sampleRate: settings.sampleRate }) : new AudioContext();
    await this.ctx.audioWorklet.addModule("/audio-tap.worklet.js");
    this.node = new AudioWorkletNode(this.ctx, "audio-tap");
    this.node.port.onmessage = (e: MessageEvent<Float32Array>) => {
      this.onLevel(peakDb(e.data));
      if (this.recording) this.chunks.push(e.data);
    };
    // The browser only runs nodes that lead to the output: route the tap to the speakers at
    // zero volume (nothing is heard; without it no samples arrive and the meter stays still).
    const mute = this.ctx.createGain();
    mute.gain.value = 0;
    this.ctx.createMediaStreamSource(this.stream).connect(this.node);
    this.node.connect(mute).connect(this.ctx.destination);
    // a context made after an await can start suspended
    if (this.ctx.state === "suspended") await this.ctx.resume();
    track.addEventListener("ended", this.deviceListener);
    navigator.mediaDevices.addEventListener("devicechange", this.deviceListener);
    this.info = {
      label: track.label,
      deviceId: settings.deviceId ?? "",
      rate: this.ctx.sampleRate,
      channels: settings.channelCount ?? 1,
      requested: { ...REQUESTED },
      applied: { ...appliedOf(settings), sampleRate: this.ctx.sampleRate },
    };
    return this.info;
  }

  start() {
    this.chunks = [];
    this.recording = true;
  }

  /** The recording as a WAV; null if nothing was captured. */
  stop(): Blob | null {
    this.recording = false;
    const total = this.chunks.reduce((n, c) => n + c.length, 0);
    if (!total || !this.ctx) return null;
    const all = new Float32Array(total);
    let at = 0;
    for (const c of this.chunks) {
      all.set(c, at);
      at += c.length;
    }
    this.chunks = [];
    return encodeWav16(all, this.ctx.sampleRate);
  }

  get isRecording() {
    return this.recording;
  }

  close() {
    this.recording = false;
    this.chunks = [];
    navigator.mediaDevices?.removeEventListener?.("devicechange", this.deviceListener);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.node?.disconnect();
    void this.ctx?.close();
    this.stream = null;
    this.ctx = null;
    this.node = null;
    this.info = null;
  }
}

/** Audio inputs; labels appear only after the microphone permission was given once. */
export async function audioInputs(): Promise<{ deviceId: string; label: string }[]> {
  const all = await navigator.mediaDevices.enumerateDevices();
  return all.filter((d) => d.kind === "audioinput").map((d) => ({ deviceId: d.deviceId, label: d.label }));
}
