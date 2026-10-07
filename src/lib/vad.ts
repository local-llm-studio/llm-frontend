// Simple voice activity detection in the browser: loudness (RMS) of the microphone signal
// compared with a running estimate of the background noise. Good enough to tell "talking" from
// "quiet"; Whisper's own VAD trims the silence from each recording afterwards.
//
// The noise estimate follows the quiet parts slowly, so a click or a word at the start cannot
// push the threshold up for good, and the threshold is capped so normal speech always counts.

export interface VadEvents {
  onSpeechStart?: () => void;
  /** The browser keeps audio paused until the user clicks or presses a key on the page. */
  onNeedsGesture?: (waiting: boolean) => void;
  /** Called once per utterance when it has been quiet for `silenceMs` after speech. */
  onSilence: () => void;
  /** Current loudness and the threshold for speech, about 10 times a second (for a meter). */
  onLevel?: (level: number, threshold: number) => void;
}

const POLL_MS = 50;
const WARMUP_MS = 200; // first samples only seed the noise estimate
const MIN_THRESHOLD = 0.006; // never treat sound quieter than this as speech
const MAX_THRESHOLD = 0.04; // normal speech near a laptop mic is louder than this
const NOISE_FACTOR = 2.5; // speech is this many times louder than the background noise
const NOISE_ADAPT = 0.05; // how fast the noise estimate follows quiet sound (per poll)
const LEVEL_EVERY = 2; // report the level every 2 polls (~10 per second)

export class SilenceDetector {
  private ctx: AudioContext;
  private analyser: AnalyserNode;
  private buf: Float32Array<ArrayBuffer>;
  private timer: ReturnType<typeof setInterval> | null = null;
  private noise = 0;
  private polls = 0;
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
    if (this.ctx.state === "suspended") {
      // Started without a click (hands-free auto start): resume on the first interaction.
      this.events.onNeedsGesture?.(true);
      const resume = () => {
        void this.ctx.resume().then(() => {
          this.startedAt = performance.now(); // seed the noise estimate again now that audio flows
          this.noise = 0;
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

  threshold(): number {
    return Math.min(MAX_THRESHOLD, Math.max(MIN_THRESHOLD, this.noise * NOISE_FACTOR));
  }

  private tick() {
    const now = performance.now();
    const rms = this.level();
    if (++this.polls % LEVEL_EVERY === 0) this.events.onLevel?.(rms, this.threshold());
    if (now - this.startedAt < WARMUP_MS) {
      // Seed with the quietest sample, not the loudest: a click must not raise the floor.
      this.noise = this.noise === 0 ? rms : Math.min(this.noise, rms);
      return;
    }
    const speaking = rms > this.threshold();
    if (!speaking) this.noise += (rms - this.noise) * NOISE_ADAPT;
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
