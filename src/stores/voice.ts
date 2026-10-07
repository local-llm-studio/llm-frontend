// Microphone, transcription and read-aloud state.
//
// Two mic modes:
// - "press": click Speak, talk; recording stops by itself after 3 s of quiet (or on a second
//   click), then the text is transcribed.
// - "always": hands-free. The mic stays open; each time you stop talking for a moment the
//   utterance is transcribed and handed over. Listening pauses while a reply is being written
//   or read aloud, so the app never records its own voice.
import { create } from "zustand";
import { ApiError } from "@/api/client";
import { laoSpeech, transcribe } from "@/api/voice";
import { BCP47, detectLang, pickVoice, stripMarkdown } from "@/lib/speech";
import { SilenceDetector } from "@/lib/vad";

export type MicMode = "press" | "always";
export type MicState = "idle" | "listening" | "recording" | "transcribing";

export const PRESS_SILENCE_MS = 3000;
export const ALWAYS_SILENCE_MS = 1200;
const PRESS_NO_SPEECH_MS = 15_000; // give up if nothing is said after pressing Speak
const ALWAYS_MAX_IDLE_MS = 30_000; // restart an idle recording so it never grows large
const POLL_MS = 300;

export interface MicOptions {
  mode: MicMode;
  lang: string;
  onText: (text: string) => void;
  /** True while a reply is streaming; always-on listening waits until it is false. */
  isBusy: () => boolean;
}

interface VoiceState {
  mic: MicState;
  mode: MicMode | null;
  /** Hands-free listening is waiting for one click on the page (browser audio policy). */
  needsGesture: boolean;
  /** The user stopped hands-free listening; do not start it again by itself. */
  handsFreeStopped: boolean;
  error: ApiError | null;
  speaking: boolean;
  toggleMic: (opts: MicOptions) => Promise<void>;
  stopMic: () => void;
  speak: (markdown: string) => Promise<void>;
  stopSpeech: () => void;
  clearError: () => void;
}

// Session objects live outside the store: they are not UI state.
let stream: MediaStream | null = null;
let detector: SilenceDetector | null = null;
let recorder: MediaRecorder | null = null;
let recorderStartedAt = 0;
let poller: ReturnType<typeof setInterval> | null = null;
let pressStoppedByUser = false;
let session = 0; // bumps on stop, so late callbacks from an old session do nothing

let player: HTMLAudioElement | null = null;
let speechToken = 0;

function micError(e: unknown): ApiError {
  const name = (e as DOMException)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return new ApiError("MIC_DENIED");
  if (name === "NotFoundError" || name === "OverconstrainedError") return new ApiError("MIC_NOT_FOUND");
  return new ApiError("MIC_FAILED");
}

async function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return now;
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}

export const useVoice = create<VoiceState>((set, get) => {
  /** Start recording one utterance; `onDone` gets the audio, or null if it was discarded. */
  function startRecorder(onDone: (audio: Blob | null) => void) {
    if (!stream) return;
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    let discard = false;
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = () => onDone(discard ? null : new Blob(chunks, { type: rec.mimeType || "audio/webm" }));
    (rec as MediaRecorder & { discard?: () => void }).discard = () => {
      discard = true;
      rec.stop();
    };
    rec.start();
    recorder = rec;
    recorderStartedAt = performance.now();
  }

  function discardRecorder() {
    const rec = recorder as (MediaRecorder & { discard?: () => void }) | null;
    recorder = null;
    if (rec && rec.state !== "inactive") rec.discard?.();
  }

  async function handleAudio(audio: Blob | null, opts: MicOptions, mySession: number) {
    if (!audio || mySession !== session) return;
    set({ mic: "transcribing" });
    try {
      const { text } = await transcribe(audio, opts.lang);
      if (mySession === session && text) opts.onText(text);
    } catch (e) {
      if (mySession === session) set({ error: e instanceof ApiError ? e : new ApiError("TRANSCRIBE_FAILED") });
      if (opts.mode === "always") {
        // Stop, and do not start again by itself: it would keep failing in a loop.
        get().stopMic();
        set({ handsFreeStopped: true });
      }
    }
  }

  function closeSession() {
    session++;
    if (poller) clearInterval(poller);
    poller = null;
    detector?.stop();
    detector = null;
    discardRecorder();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  async function startPress(opts: MicOptions, mySession: number) {
    let spoke = false;
    pressStoppedByUser = false;
    const finish = () => {
      const rec = recorder;
      recorder = null;
      if (rec && rec.state !== "inactive") rec.stop();
    };
    detector = new SilenceDetector(stream!, PRESS_SILENCE_MS, {
      onSpeechStart: () => {
        spoke = true;
      },
      onSilence: finish,
    });
    startRecorder(async (audio) => {
      closeSessionKeepCounter();
      // A click on "Stop recording" always transcribes, even if the speech was quiet.
      if (spoke || pressStoppedByUser) await handleAudio(audio, opts, mySession);
      if (mySession === session) set({ mic: "idle", mode: null });
    });
    detector.start();
    // Nothing said for a while: stop without sending anything.
    poller = setInterval(() => {
      if (!spoke && performance.now() - recorderStartedAt > PRESS_NO_SPEECH_MS) {
        discardRecorder();
        closeSession();
        set({ mic: "idle", mode: null });
      }
    }, POLL_MS);
    set({ mic: "recording" });
  }

  /** Stop the mic but keep `session`, so the transcription of the last recording still lands. */
  function closeSessionKeepCounter() {
    if (poller) clearInterval(poller);
    poller = null;
    detector?.stop();
    detector = null;
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  function startAlways(opts: MicOptions, mySession: number) {
    let cutting = false;
    const listen = () => {
      if (mySession !== session || recorder) return;
      detector?.reset();
      startRecorder(async (audio) => {
        await handleAudio(audio, opts, mySession);
        cutting = false;
        if (mySession === session) set({ mic: "listening" });
      });
      set({ mic: "listening" });
    };
    detector = new SilenceDetector(stream!, ALWAYS_SILENCE_MS, {
      onNeedsGesture: (waiting) => set({ needsGesture: waiting }),
      onSpeechStart: () => recorder && set({ mic: "recording" }),
      onSilence: () => {
        if (!recorder || cutting) return;
        cutting = true;
        const rec = recorder;
        recorder = null;
        rec.stop(); // onstop above transcribes and sends it
      },
    });
    detector.start();
    poller = setInterval(() => {
      if (mySession !== session) return;
      const busy = opts.isBusy() || get().speaking || get().mic === "transcribing" || cutting;
      if (busy) {
        // Do not record the reply being read aloud; keep an utterance already in progress.
        if (recorder && !detector?.heardSpeech) discardRecorder();
        return;
      }
      if (!recorder) listen();
      else if (!detector?.heardSpeech && performance.now() - recorderStartedAt > ALWAYS_MAX_IDLE_MS) {
        discardRecorder();
        listen();
      }
    }, POLL_MS);
    listen();
  }

  return {
    mic: "idle",
    mode: null,
    needsGesture: false,
    handsFreeStopped: false,
    error: null,
    speaking: false,

    toggleMic: async (opts) => {
      const { mic, mode } = get();
      if (mic !== "idle") {
        // Press mode: a second click ends the utterance now. Always-on: a click stops listening.
        if (mode === "press" && mic === "recording" && recorder) {
          pressStoppedByUser = true;
          const rec = recorder;
          recorder = null;
          rec.stop();
        } else if (mode === "always") {
          get().stopMic();
          set({ handsFreeStopped: true });
        }
        return;
      }
      get().stopSpeech();
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (e) {
        // Do not retry by itself after a refusal: that would loop on a blocked microphone.
        set({ error: micError(e), handsFreeStopped: true });
        return;
      }
      const mySession = ++session;
      set({ mode: opts.mode, error: null, handsFreeStopped: false });
      if (opts.mode === "always") startAlways(opts, mySession);
      else await startPress(opts, mySession);
    },

    stopMic: () => {
      closeSession();
      set({ mic: "idle", mode: null, needsGesture: false });
    },

    speak: async (markdown) => {
      get().stopSpeech();
      const token = ++speechToken;
      const text = stripMarkdown(markdown);
      if (!text) return;
      const lang = detectLang(text);
      set({ speaking: true });
      try {
        if (lang === "lo") {
          const wav = await laoSpeech(text);
          if (token !== speechToken) return;
          const url = URL.createObjectURL(wav);
          player = new Audio(url);
          await new Promise<void>((resolve) => {
            player!.onended = player!.onerror = () => resolve();
            player!.play().catch(() => resolve());
          });
          URL.revokeObjectURL(url);
        } else {
          const voice = pickVoice(await waitForVoices(), lang);
          if (token !== speechToken) return;
          if (!voice) {
            set({ error: new ApiError("TTS_NO_VOICE", { language: lang }) });
            return;
          }
          const u = new SpeechSynthesisUtterance(text);
          u.voice = voice;
          u.lang = BCP47[lang];
          await new Promise<void>((resolve) => {
            u.onend = u.onerror = () => resolve();
            speechSynthesis.speak(u);
          });
        }
      } catch (e) {
        if (token === speechToken) set({ error: e instanceof ApiError ? e : new ApiError("TTS_FAILED") });
      } finally {
        if (token === speechToken) set({ speaking: false });
      }
    },

    stopSpeech: () => {
      speechToken++;
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      player?.pause();
      player = null;
      set({ speaking: false });
    },

    clearError: () => set({ error: null }),
  };
});
