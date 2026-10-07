// Simple voice activity detection in the browser, robust to steady background noise.
//
// - Noise floor = the quietest loudness (RMS) seen in the last few seconds. Speech always has
//   short gaps between words, so this follows a fan, a TV or traffic without being fooled by
//   one loud click.
// - Two thresholds (hysteresis): speech must be clearly louder than the floor to start, and
//   only has to fall back near the floor to count as quiet. So a pause is detected even when
//   the room is never silent.
// - An utterance is cut after `maxUtteranceMs` in any case, so noise can never keep it open.
// - Only the speech band (about 150-4000 Hz) is measured: fan rumble and hiss are filtered out.
// - Sound must stay above the threshold for a moment (`START_HOLD_MS`) to count, so clicks,
//   taps and short bumps do not start a recording.
// Whisper's own VAD trims the silence from each recording afterwards.

export interface VadEvents {
  onSpeechStart?: () => void;
  /** The browser keeps audio paused until the user clicks or presses a key on the page. */
  onNeedsGesture?: (waiting: boolean) => void;
  /** Called once per utterance after `silenceMs` of quiet (or when it gets too long). */
  onSilence: (speechMs: number) => void;
  /** Current loudness and the threshold for speech, about 10 times a second (for a meter). */
  onLevel?: (level: number, threshold: number) => void;
}

const POLL_MS = 50;
const FLOOR_WINDOW_MS = 4000;
const START_HOLD_MS = 250; // loud for this long before it counts as speech
const END_FACTOR = 1.8; // speech counts as quiet again below this many times the noise floor
const BAND_LOW_HZ = 150;
const BAND_HIGH_HZ = 4000;

export type Sensitivity = "low" | "medium" | "high";
/** minStart: never treat quieter sound as speech; startFactor: times the noise floor. */
export const SENSITIVITY: Record<Sensitivity, { minStart: number; startFactor: number }> = {
  low: { minStart: 0.02, startFactor: 4 },
  medium: { minStart: 0.012, startFactor: 3 },
  high: { minStart: 0.006, startFactor: 2.5 },
};
const LEVEL_EVERY = 2; // report the level every 2 polls (~10 per second)
export const MAX_UTTERANCE_MS = 20_000;

export class SilenceDetector {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private buf: Float32Array<ArrayBuffer>;
  private timer: ReturnType<typeof setInterval> | null = null;
  private history: number[] = [];
  private polls = 0;
  private speechStartedAt = 0;
  private lastVoiceAt = 0;
  private loudPolls = 0;
  private minStart: number;
  private startFactor: number;
  heardSpeech = false;

  constructor(
    stream: MediaStream,
    private silenceMs: number,
    private events: VadEvents,
    private maxUtteranceMs = MAX_UTTERANCE_MS,
    sensitivity: Sensitivity = "medium",
  ) {
    ({ minStart: this.minStart, startFactor: this.startFactor } = SENSITIVITY[sensitivity]);
    this.ctx = new AudioContext();
    const source = this.ctx.createMediaStreamSource(stream);
    const highpass = this.ctx.createBiquadFilter();
    highpass.type = "highpass";
    highpass.frequency.value = BAND_LOW_HZ;
    const lowpass = this.ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = BAND_HIGH_HZ;
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    source.connect(highpass);
    highpass.connect(lowpass);
    lowpass.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
  }

  private level(): number {
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (const v of this.buf) sum += v * v;
    return Math.sqrt(sum / this.buf.length);
  }

  start() {
    this.timer = setInterval(() => this.tick(), POLL_MS);
    if (this.ctx.state === "suspended") {
      // Started without a click (hands-free auto start): resume on the first interaction.
      this.events.onNeedsGesture?.(true);
      const resume = () => {
        void this.ctx.resume().then(() => {
          this.history = []; // the samples so far were silence from a paused context
          this.events.onNeedsGesture?.(false);
        });
      };
      void this.ctx.resume().then(() => this.ctx.state === "running" && this.events.onNeedsGesture?.(false));
      for (const type of ["pointerdown", "keydown"]) document.addEventListener(type, resume, { once: true });
    }
  }

  /** Forget the current utterance and listen for the next one. */
  reset() {
    this.heardSpeech = false;
    this.lastVoiceAt = 0;
    this.loudPolls = 0;
  }

  private floor(): number {
    return this.history.length ? Math.min(...this.history) : 0;
  }

  /** Loudness above which sound starts to count as speech. */
  threshold(): number {
    return Math.max(this.minStart, this.floor() * this.startFactor);
  }

  private tick() {
    const now = performance.now();
    const rms = this.level();
    this.history.push(rms);
    if (this.history.length > FLOOR_WINDOW_MS / POLL_MS) this.history.shift();
    if (++this.polls % LEVEL_EVERY === 0) this.events.onLevel?.(rms, this.threshold());

    if (!this.heardSpeech) {
      this.loudPolls = rms > this.threshold() ? this.loudPolls + 1 : 0;
      if (this.loudPolls * POLL_MS >= START_HOLD_MS) {
        this.heardSpeech = true;
        this.loudPolls = 0;
        this.speechStartedAt = now - START_HOLD_MS;
        this.lastVoiceAt = now;
        this.events.onSpeechStart?.();
      }
      return;
    }
    const endLevel = Math.max(this.minStart * 0.7, this.floor() * END_FACTOR);
    if (rms > endLevel) this.lastVoiceAt = now;
    const quietLongEnough = now - this.lastVoiceAt >= this.silenceMs;
    const tooLong = now - this.speechStartedAt >= this.maxUtteranceMs;
    if (quietLongEnough || tooLong) {
      this.heardSpeech = false;
      this.events.onSilence(this.lastVoiceAt - this.speechStartedAt);
    }
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ctx.close();
  }
}
