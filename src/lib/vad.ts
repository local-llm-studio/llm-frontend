// Simple voice activity detection in the browser: loudness (RMS) of the microphone signal
// compared with the background noise measured at the start. Good enough to tell "talking" from
// "quiet"; Whisper's own VAD trims the silence from each recording afterwards.

export interface VadEvents {
  onSpeechStart?: () => void;
  /** Called once per utterance when it has been quiet for `silenceMs` after speech. */
  onSilence: () => void;
}

const POLL_MS = 50;
const CALIBRATE_MS = 300;
const MIN_LEVEL = 0.015; // never treat sound quieter than this as speech
const NOISE_FACTOR = 3; // speech is this many times louder than the background noise

export class SilenceDetector {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private buf: Float32Array<ArrayBuffer>;
  private timer: ReturnType<typeof setInterval> | null = null;
  private noise = 0;
  private startedAt = 0;
  private lastVoiceAt = 0;
  heardSpeech = false;

  constructor(
    stream: MediaStream,
    private silenceMs: number,
    private events: VadEvents,
  ) {
    this.ctx = new AudioContext();
    const source = this.ctx.createMediaStreamSource(stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
  }

  private level(): number {
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    return Math.sqrt(sum / this.buf.length);
  }

  start() {
    this.startedAt = performance.now();
    this.timer = setInterval(() => this.tick(), POLL_MS);
  }

  /** Forget the current utterance and listen for the next one. */
  reset() {
    this.heardSpeech = false;
    this.lastVoiceAt = 0;
  }

  private tick() {
    const now = performance.now();
    const rms = this.level();
    if (now - this.startedAt < CALIBRATE_MS) {
      this.noise = Math.max(this.noise, rms);
      return;
    }
    const speaking = rms > Math.max(MIN_LEVEL, this.noise * NOISE_FACTOR);
    if (speaking) {
      if (!this.heardSpeech) this.events.onSpeechStart?.();
      this.heardSpeech = true;
      this.lastVoiceAt = now;
    } else if (this.heardSpeech && now - this.lastVoiceAt >= this.silenceMs) {
      this.heardSpeech = false;
      this.events.onSilence();
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx.close();
  }
}
