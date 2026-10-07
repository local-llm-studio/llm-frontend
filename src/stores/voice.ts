// Microphone, transcription and read-aloud state.
import { create } from "zustand";
import { ApiError } from "@/api/client";
import { laoSpeech, transcribe } from "@/api/voice";
import { BCP47, detectLang, pickVoice, stripMarkdown } from "@/lib/speech";

export type MicState = "idle" | "recording" | "transcribing";

interface VoiceState {
  mic: MicState;
  error: ApiError | null;
  speaking: boolean;
  recorder: MediaRecorder | null;
  /** Starts or stops recording. `onText` receives the transcript. */
  toggleMic: (lang: string, onText: (text: string) => void) => Promise<void>;
  speak: (markdown: string) => Promise<void>;
  stopSpeech: () => void;
  clearError: () => void;
}

let player: HTMLAudioElement | null = null;
let speechToken = 0; // a newer speak() or stopSpeech() cancels an older one

function micError(e: unknown): ApiError {
  const name = (e as DOMException)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return new ApiError("MIC_DENIED");
  if (name === "NotFoundError" || name === "OverconstrainedError") return new ApiError("MIC_NOT_FOUND");
  return new ApiError("MIC_FAILED");
}

async function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  const now = speechSynthesis.getVoices();
  if (now.length) return now;
  // Chromium fills the list asynchronously.
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}

export const useVoice = create<VoiceState>((set, get) => ({
  mic: "idle",
  error: null,
  speaking: false,
  recorder: null,

  toggleMic: async (lang, onText) => {
    const { mic, recorder } = get();
    if (mic === "recording" && recorder) {
      recorder.stop(); // onstop below transcribes
      return;
    }
    if (mic !== "idle") return;
    get().stopSpeech();
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      set({ error: micError(e) });
      return;
    }
    const chunks: Blob[] = [];
    const rec = new MediaRecorder(stream);
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      set({ mic: "transcribing", recorder: null });
      try {
        const audio = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const { text } = await transcribe(audio, lang);
        if (text) onText(text);
      } catch (e) {
        set({ error: e instanceof ApiError ? e : new ApiError("TRANSCRIBE_FAILED") });
      } finally {
        set({ mic: "idle" });
      }
    };
    rec.start();
    set({ mic: "recording", recorder: rec, error: null });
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
}));
