// Simple voice activity detection in the browser, robust to steady background noise.
//
// - Noise floor = the quietest loudness (RMS) seen in the last few seconds. Speech always has
//   short gaps between words, so this follows a fan, a TV or traffic without being fooled by
//   one loud click.
// - Two thresholds (hysteresis): speech must be clearly louder than the floor to start, and
//   only has to fall back near the floor to count as quiet. So a pause is detected even when
//   the room is never silent.
// - An utterance is cut after `maxUtteranceMs` in any case, so noise can never keep it open.
// Whisper's own VAD trims the silence from each recording afterwards.

export interface VadEvents {
  onSpeechStart?: () => void;
  /** The browser keeps audio paused until the user clicks or presses a key on the page. */
  onNeedsGesture?: (waiting: boolean) => void;
  /** Called once per utterance after `silenceMs` of quiet (or when it gets too long). */
  onSilence: () => void;
  /** Current loudness and the threshold for speech, about 10 times a second (for a meter). */
  onLevel?: (level: number, threshold: number) => void;
}

const POLL_MS = 50;
const FLOOR_WINDOW_MS = 4000;
const MIN_START = 0.006; // never treat sound quieter than this as speech
const START_FACTOR = 3; // speech starts at this many times the noise floor
const END_FACTOR = 1.8; // and counts as quiet again below this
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
  heardSpeech = false;

  constructor(
    stream: MediaStream,
    private silenceMs: number,
    private events: VadEvents,
    private maxUtteranceMs = MAX_UTTERANCE_MS,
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
  }

  private floor(): number {
    return this.history.length ? Math.min(...this.history) : 0;
  }

  /** Loudness above which sound starts to count as speech. */
  threshold(): number {
    return Math.max(MIN_START, this.floor() * START_FACTOR);
  }

  private tick() {
    const now = performance.now();
    const rms = this.level();
    this.history.push(rms);
    if (this.history.length > FLOOR_WINDOW_MS / POLL_MS) this.history.shift();
    if (++this.polls % LEVEL_EVERY === 0) this.events.onLevel?.(rms, this.threshold());

    if (!this.heardSpeech) {
      if (rms > this.threshold()) {
        this.heardSpeech = true;
        this.speechStartedAt = this.lastVoiceAt = now;
        this.events.onSpeechStart?.();
      }
      return;
    }
    const endLevel = Math.max(MIN_START * 0.7, this.floor() * END_FACTOR);
    if (rms > endLevel) this.lastVoiceAt = now;
    const quietLongEnough = now - this.lastVoiceAt >= this.silenceMs;
    const tooLong = now - this.speechStartedAt >= this.maxUtteranceMs;
    if (quietLongEnough || tooLong) {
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
