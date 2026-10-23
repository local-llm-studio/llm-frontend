// Microphone, transcription and read-aloud state.
//
// Two mic modes:
// - "press": click Speak to start recording, click again to stop; then the text is transcribed
//   (and sent when "Send after speaking" is on).
// - "always": hands-free. The mic stays open; each time you stop talking for a moment the
//   utterance is transcribed and handed over. Listening pauses while a reply is being written
//   or read aloud, so the app never records its own voice.
import { create } from "zustand";
import { ApiError } from "@/api/client";
import type { SettingsResponse } from "@/api/settings";
import { laoSpeech, transcribe, voiceSpeech } from "@/api/voice";
import { queryClient } from "@/lib/queryClient";
import { BCP47, type SpeechLang, detectLang, pickVoice, speechChunks, stripMarkdown } from "@/lib/speech";
import { type Sensitivity, SilenceDetector } from "@/lib/vad";

// "wake" (Phase 13, rule V-1): listens only for the wake phrase; short utterances are
// transcribed in memory and dropped unless they start with it
export type MicMode = "press" | "always" | "wake";
export type MicState = "idle" | "listening" | "recording" | "transcribing";

export const ALWAYS_SILENCE_MS = 1200;
/** A voice conversation answers sooner: a shorter pause ends what you said (Phase 14 item 113). */
export const CONVERSATION_SILENCE_MS = 900;
export const MIN_UTTERANCE_MS = 400;
/** Wake listening transcribes only short utterances (a wake phrase is short); longer speech is
 * dropped without being transcribed. */
export const WAKE_MAX_SPEECH_MS = 3500;
/** "Hey" said once is often shorter than MIN_UTTERANCE_MS: wake listening keeps shorter sounds. */
export const WAKE_MIN_SPEECH_MS = 150;

/**
 * A transcript that is not real speech: broken characters (U+FFFD), or one letter repeated many
 * times ("ລລລລລລ"), which the speech model writes when it is forced into the wrong language or
 * hears almost nothing. Such text is not sent; the user is asked to say it again.
 */
export function isGarbled(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  if (t.includes("\uFFFD")) return true;
  if (/(\p{L}\p{M}*)\1{5,}/u.test(t)) return true; // the same letter 6+ times in a row
  const letters = [...t.replace(/[^\p{L}]/gu, "")];
  // a long text made of only one or two different letters
  return letters.length >= 12 && new Set(letters).size <= 2;
}
const ALWAYS_MAX_IDLE_MS = 30_000; // restart an idle recording so it never grows large
const POLL_MS = 300;

export interface MicOptions {
  mode: MicMode;
  lang: string;
  sensitivity?: Sensitivity;
  onText: (text: string) => void;
  /** True while a reply is streaming; always-on listening waits until it is false. */
  isBusy: () => boolean;
  /** Hands-free turns itself off after this many minutes without speech (0 = never). */
  idleMinutes?: number;
  /** Hands-free: speaking while a reply is read aloud stops the reading (barge-in). */
  bargeIn?: boolean;
  /** Hands-free: how long a pause ends an utterance (ALWAYS_SILENCE_MS when not given). */
  silenceMs?: number;
}

interface VoiceState {
  mic: MicState;
  mode: MicMode | null;
  /** Hands-free listening is waiting for one click on the page (browser audio policy). */
  needsGesture: boolean;
  /** Hands-free listening is paused while a reply is written or read aloud. */
  paused: boolean;
  /** Live microphone loudness and the speech threshold (hands-free mode), for the level meter. */
  micLevel: number;
  micThreshold: number;
  /** The user stopped hands-free listening; do not start it again by itself. */
  handsFreeStopped: boolean;
  /** Hands-free turned itself off after this many idle minutes (shown once). */
  idleStopped: number | null;
  /** The last utterance came out garbled and was not sent (when, for the "say it again" note). */
  unclearAt: number | null;
  /** Wake listening: the last short utterance that was not the phrase, shown briefly on the status
   * bar so you can tell it hears you (never saved). */
  wakeHeard: { text: string; at: number } | null;
  /** The chosen voice was not used for the last reading; the default one read it (why: a kind). */
  fellBack: string | null;
  error: ApiError | null;
  speaking: boolean;
  toggleMic: (opts: MicOptions) => Promise<void>;
  stopMic: () => void;
  speak: (markdown: string) => Promise<void>;
  /** Spoken replies while the model writes (Phase 14): stop what is spoken and get a token for
   * the pieces of one reply; `enqueueSpeech` plays them in order, and does nothing once speech
   * was stopped (Esc, barge-in, the end of the conversation). */
  beginSpeech: () => number;
  enqueueSpeech: (plainText: string, token: number) => void;
  stopSpeech: () => void;
  clearError: () => void;
  /** Phase 13 voice conversation (like ChatGPT's): hands-free listening, sending after each
   * pause and reading replies aloud, whatever the saved voice settings say; nothing is saved. */
  conversation: boolean;
  /** Replies are read aloud also outside a voice conversation (Look's live talk). */
  speakReplies: boolean;
  /** "full": the screen over the chat (the voice button); "bubble": a small box in the corner of
   * any page (the wake phrase), so the page you are on stays open. */
  conversationView: "full" | "bubble";
  /** The chat a bubble conversation writes into (made once, then reused while the app runs). */
  voiceChatId: string | null;
  startConversation: (view?: "full" | "bubble") => void;
  endConversation: () => void;
}

// Session objects live outside the store: they are not UI state.
let stream: MediaStream | null = null;
let detector: SilenceDetector | null = null;
let recorder: MediaRecorder | null = null;
let recorderStartedAt = 0;
let poller: ReturnType<typeof setInterval> | null = null;
let sendNow: (() => void) | null = null; // hands-free: end the current utterance now
let session = 0; // bumps on stop, so late callbacks from an old session do nothing
// A start waiting for the microphone: a newer start cancels it, and wake listening does not start
// meanwhile (it would take the mic from a press of the mic button).
let starting = 0;
let startingMode: MicMode | null = null;

let player: HTMLAudioElement | null = null;
let speechToken = 0;
// the queue of `enqueueSpeech`: the last piece being made and the last one being played
let lastPrepared: Promise<unknown> = Promise.resolve();
let lastPlayed: Promise<unknown> = Promise.resolve();
let queued = 0;

function micError(e: unknown): ApiError {
  const name = (e as DOMException)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return new ApiError("MIC_DENIED");
  if (name === "NotFoundError" || name === "OverconstrainedError") return new ApiError("MIC_NOT_FOUND");
  return new ApiError("MIC_FAILED");
}

/**
 * Speak one piece and resolve when it is over. Chromium sometimes never fires "end" (for
 * example after a long utterance), which would leave hands-free mode waiting forever, so a
 * watchdog also resolves once the engine reports it is no longer speaking.
 */
function speakPiece(
  text: string,
  voice: SpeechSynthesisVoice,
  lang: string,
  cancelled: () => boolean,
  rate = 1,
): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const started = Date.now();
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(watchdog);
      resolve();
    };
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.lang = lang;
    u.rate = rate; // the read-aloud speed setting (1 = normal)
    u.onend = u.onerror = finish;
    speechSynthesis.speak(u);
    const watchdog = setInterval(() => {
      if (cancelled()) finish();
      else if (Date.now() - started > 1000 && !speechSynthesis.speaking && !speechSynthesis.pending) finish();
    }, 250);
  });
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

/** Speech made and ready to play: a WAV from the app, or pieces for the browser's voice. */
type ReadySpeech = { wav: Blob } | { pieces: string[]; voice: SpeechSynthesisVoice; lang: SpeechLang } | null;

export const useVoice = create<VoiceState>((set, get) => {
  /** Make the speech for plain text (not played yet). Lao always comes from the app (the chosen
   * voice or the current one); Thai and English only when a voice was chosen for them in
   * Settings, otherwise the browser speaks. */
  async function prepare(text: string, token: number): Promise<ReadySpeech> {
    const lang = detectLang(text);
    try {
      if (lang === "lo") {
        const lao = await laoSpeech(text);
        set({ fellBack: lao.fallback }); // say so rather than change voices silently
        return { wav: lao.wav };
      }
      const wav = await voiceSpeech(text, lang);
      if (wav) return { wav };
      const voice = pickVoice(await waitForVoices(), lang);
      if (!voice) {
        if (token === speechToken) set({ error: new ApiError("TTS_NO_VOICE", { language: lang }) });
        return null;
      }
      // Short pieces, one after the other: Chromium can stop long utterances silently.
      return { pieces: speechChunks(text), voice, lang };
    } catch (e) {
      if (token === speechToken) set({ error: e instanceof ApiError ? e : new ApiError("TTS_FAILED") });
      return null;
    }
  }

  /** Play made speech to the end (or until speech is stopped). */
  async function play(ready: ReadySpeech, token: number): Promise<void> {
    if (!ready || token !== speechToken) return;
    if ("wav" in ready) {
      const url = URL.createObjectURL(ready.wav);
      player = new Audio(url);
      await new Promise<void>((resolve) => {
        player!.onended = player!.onerror = () => resolve();
        player!.play().catch(() => resolve());
      });
      URL.revokeObjectURL(url);
      return;
    }
    for (const piece of ready.pieces) {
      if (token !== speechToken) return;
      const rate = queryClient.getQueryData<SettingsResponse>(["settings"])?.values["voice.speed"] ?? 1;
      await speakPiece(piece, ready.voice, BCP47[ready.lang], () => token !== speechToken, rate);
    }
  }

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
      const { text } = await transcribe(audio, opts.lang, opts.mode === "wake");
      if (mySession !== session || !text) return;
      if (isGarbled(text)) {
        // wake listening drops it quietly; elsewhere the user is asked to say it again
        if (opts.mode !== "wake") set({ unclearAt: Date.now() });
        return;
      }
      set({ unclearAt: null });
      opts.onText(text);
    } catch (e) {
      if (mySession === session) set({ error: e instanceof ApiError ? e : new ApiError("TRANSCRIBE_FAILED") });
      if (opts.mode === "always" || opts.mode === "wake") {
        // Stop, and do not start again by itself: it would keep failing in a loop.
        get().stopMic();
        set({ handsFreeStopped: true });
      }
    }
  }

  function closeSession() {
    session++;
    sendNow = null;
    if (poller) clearInterval(poller);
    poller = null;
    detector?.stop();
    detector = null;
    discardRecorder();
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
  }

  function startPress(opts: MicOptions, mySession: number) {
    // Recording runs until the second click (see toggleMic), then it is transcribed.
    startRecorder(async (audio) => {
      closeSessionKeepCounter();
      await handleAudio(audio, opts, mySession);
      if (mySession === session) set({ mic: "idle", mode: null });
    });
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
    // Privacy: hands-free does not stay on forever. Speech, a reply being written and a reply
    // being read aloud all count as activity.
    let lastActivity = performance.now();
    const idleMs = (opts.idleMinutes ?? 10) * 60_000;
    const cut = () => {
      if (!recorder || cutting) return;
      cutting = true;
      const rec = recorder;
      recorder = null;
      detector?.reset();
      rec.stop(); // onstop transcribes and sends it
    };
    sendNow = cut;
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
    detector = new SilenceDetector(
      stream!,
      opts.silenceMs ?? ALWAYS_SILENCE_MS,
      {
      onNeedsGesture: (waiting) => set({ needsGesture: waiting }),
      onLevel: (level, threshold) => set({ micLevel: level, micThreshold: threshold }),
      onSpeechStart: () => {
        lastActivity = performance.now();
        // Barge-in: talking over the reply stops the reading and starts a new utterance.
        if (opts.bargeIn && get().speaking) {
          get().stopSpeech();
          listen();
        }
        if (recorder) set({ mic: "recording" });
      },
      onSilence: (speechMs) => {
        // Too short to be a sentence (a cough, a bump): drop it and keep listening. Wake
        // listening also drops anything longer than a wake phrase, untranscribed.
        const min = opts.mode === "wake" ? WAKE_MIN_SPEECH_MS : MIN_UTTERANCE_MS;
        if (speechMs < min || (opts.mode === "wake" && speechMs > WAKE_MAX_SPEECH_MS)) {
          discardRecorder();
          set({ mic: "listening" });
        } else cut();
      },
      },
      undefined,
      opts.sensitivity,
    );
    detector.start();
    poller = setInterval(() => {
      if (mySession !== session) return;
      const busy = opts.isBusy() || get().speaking || get().mic === "transcribing" || cutting;
      if (busy !== get().paused) set({ paused: busy });
      if (busy || detector?.heardSpeech) lastActivity = performance.now();
      if (idleMs > 0 && performance.now() - lastActivity > idleMs) {
        get().stopMic();
        set({ handsFreeStopped: true, idleStopped: opts.idleMinutes ?? 10 });
        return;
      }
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
    paused: false,
    micLevel: 0,
    micThreshold: 0,
    handsFreeStopped: false,
    idleStopped: null,
    unclearAt: null,
    wakeHeard: null,
    fellBack: null,
    error: null,
    speaking: false,
    conversation: false,
    speakReplies: false,
    conversationView: "full",
    voiceChatId: null,

    toggleMic: async (opts) => {
      const { mic, mode } = get();
      // listening for the wake phrase gives way to anything the user asks for
      if (mic !== "idle" && mode === "wake" && opts.mode !== "wake") get().stopMic();
      else if (mic !== "idle") {
        // Press mode: a second click ends the utterance now. Hands-free: a click while you are
        // being heard sends it now (useful in a noisy room); otherwise a click stops listening.
        if (mode === "press" && mic === "recording" && recorder) {
          const rec = recorder;
          recorder = null;
          rec.stop();
        } else if (mode === "always" && mic === "recording" && sendNow) {
          sendNow();
        } else if (mode === "always") {
          get().stopMic();
          set({ handsFreeStopped: true });
        }
        return;
      }
      // the same start is already waiting (asked again by a re-render): keep that one
      if (startingMode && (opts.mode === "wake" || opts.mode === startingMode)) return;
      const myStart = ++starting;
      startingMode = opts.mode;
      get().stopSpeech();
      let got: MediaStream;
      try {
        // Ask the browser to clean the signal: less background noise, and no echo of the reply
        // being read aloud.
        got = await navigator.mediaDevices.getUserMedia({
          audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
        });
      } catch (e) {
        if (myStart !== starting) return;
        startingMode = null;
        // Do not retry by itself after a refusal: that would loop on a blocked microphone.
        set({ error: micError(e), handsFreeStopped: true });
        return;
      }
      if (myStart !== starting) {
        // a newer start took over while this one waited
        got.getTracks().forEach((t) => t.stop());
        return;
      }
      startingMode = null;
      stream = got;
      const mySession = ++session;
      set({ mode: opts.mode, error: null, handsFreeStopped: false, idleStopped: null });
      if (opts.mode === "always" || opts.mode === "wake") startAlways(opts, mySession);
      else startPress(opts, mySession);
    },

    stopMic: () => {
      // also cancels a start still waiting for the microphone
      starting++;
      startingMode = null;
      closeSession();
      set({ mic: "idle", mode: null, needsGesture: false, paused: false, micLevel: 0, micThreshold: 0 });
    },

    speak: async (markdown) => {
      get().stopSpeech();
      const token = ++speechToken;
      const text = stripMarkdown(markdown);
      if (!text) return;
      set({ speaking: true });
      try {
        await play(await prepare(text, token), token);
      } finally {
        if (token === speechToken) set({ speaking: false });
      }
    },

    beginSpeech: () => {
      get().stopSpeech();
      return ++speechToken;
    },

    enqueueSpeech: (text, token) => {
      if (token !== speechToken || !text.trim()) return;
      // made one after the other (the voice engine works on one at a time), each while the one
      // before is still playing, then played in order
      const ready = lastPrepared.then(() => prepare(text, token));
      lastPrepared = ready;
      const turn = lastPlayed
        .then(async () => {
          if (token !== speechToken) return;
          set({ speaking: true });
          await play(await ready, token);
        })
        .catch(() => {}); // one piece failing must not stop the ones after it
      lastPlayed = turn;
      queued++;
      void turn.finally(() => {
        queued--;
        if (queued === 0 && token === speechToken) set({ speaking: false });
      });
    },

    stopSpeech: () => {
      speechToken++;
      lastPrepared = lastPlayed = Promise.resolve();
      if (typeof speechSynthesis !== "undefined") speechSynthesis.cancel();
      player?.pause();
      player = null;
      set({ speaking: false });
    },

    clearError: () => set({ error: null }),
    // the mic button sees `conversation` and starts hands-free listening by itself
    startConversation: (view = "full") => {
      get().stopMic();
      set({ conversation: true, conversationView: view, handsFreeStopped: false, idleStopped: null });
    },
    endConversation: () => {
      get().stopMic();
      get().stopSpeech();
      set({ conversation: false, handsFreeStopped: true });
    },
  };
});
