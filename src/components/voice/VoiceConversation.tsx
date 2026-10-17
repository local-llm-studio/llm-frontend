// Voice conversation (Phase 13, like ChatGPT's voice mode): one button starts hands-free
// listening, each pause sends what was said, and the reply is read aloud; then it listens again.
// Everything runs on this PC (Whisper, the chat model, the reader). The saved voice settings are
// not changed: ending the conversation leaves them as they were.
import { AudioLines, Mic, MicOff, X } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { useStream } from "@/stores/stream";
import { useVoice } from "@/stores/voice";

/** The button on the message bar (in Send's place while the box is empty). */
export function VoiceModeButton({ disabled }: { disabled?: boolean }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={t("voiceMode.start")}
      title={t("voiceMode.start")}
      onClick={() => useVoice.getState().startConversation()}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-acc text-acc-ink hover:opacity-90 disabled:opacity-45"
    >
      <AudioLines aria-hidden className="size-5" />
    </button>
  );
}

type Status = "speaking" | "thinking" | "transcribing" | "hearing" | "listening" | "muted" | "click";

export function conversationStatus(v: {
  mic: string;
  speaking: boolean;
  needsGesture: boolean;
  handsFreeStopped: boolean;
  busy: boolean;
}): Status {
  if (v.speaking) return "speaking";
  if (v.busy) return "thinking";
  if (v.mic === "transcribing") return "transcribing";
  if (v.mic === "recording") return "hearing";
  if (v.mic === "listening") return "listening";
  if (v.needsGesture) return "click";
  return v.handsFreeStopped ? "muted" : "listening";
}

/** Over the chat while a conversation runs: an orb that follows your voice, the status, what
 * was said last, mute and end. Leaving the chat page ends it. */
export function VoiceConversation() {
  const { t } = useTranslation();
  const { conversation, conversationView, mic, speaking, needsGesture, handsFreeStopped, micLevel, micThreshold, endConversation, stopMic, unclearAt } =
    useVoice();
  const busy = useStream((s) => s.controller !== null);
  const said = useStream((s) => s.userMessage?.content);
  const reply = useStream((s) => s.assistant?.content);

  // leaving the chat page (or closing the app's window) ends the conversation
  useEffect(
    () => () => {
      // a bubble conversation (the wake phrase) goes on when you leave the chat page
      if (useVoice.getState().conversationView === "full") useVoice.getState().endConversation();
    },
    [],
  );
  useEffect(() => {
    if (!conversation || conversationView !== "full") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !speaking && endConversation();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [conversation, conversationView, speaking, endConversation]);

  if (!conversation || conversationView !== "full") return null;
  const status = conversationStatus({ mic, speaking, needsGesture, handsFreeStopped, busy });
  // the orb grows with the voice while listening (square root: quiet speech still shows)
  const level = status === "hearing" || status === "listening" ? Math.min(1, Math.sqrt(micLevel / Math.max(micThreshold * 4, 0.02))) : 0;
  const muted = status === "muted";

  return (
    <div role="dialog" aria-label={t("voiceMode.title")} className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-6 bg-bg/95 p-6 text-center">
      <div
        aria-hidden
        className={cn(
          "size-40 rounded-full bg-gradient-to-br from-acc to-acc/40 shadow-[0_0_60px] shadow-acc/30 transition-transform duration-100",
          (status === "speaking" || status === "thinking" || status === "transcribing") && "motion-safe:animate-pulse",
          muted && "opacity-40 grayscale",
        )}
        style={{ transform: `scale(${1 + level * 0.35})` }}
      />
      <p role="status" aria-live="polite" className="text-lg font-semibold">
        {t(`voiceMode.status.${status}`)}
      </p>
      {unclearAt && (status === "listening" || status === "hearing") && (
        // the last utterance came out garbled (wrong language or too quiet) and was not sent
        <p className="max-w-xl text-[13px] text-warn wrap-anywhere">{t("voiceMode.unclear")}</p>
      )}
      <div className="grid max-w-xl gap-1 text-[13px] text-mute">
        {said && <p className="line-clamp-2 wrap-anywhere">{t("voiceMode.you", { text: said })}</p>}
        {reply && <p className="line-clamp-3 wrap-anywhere">{reply}</p>}
      </div>
      <div className="flex gap-3">
        <button
          type="button"
          aria-pressed={muted}
          aria-label={t(muted ? "voiceMode.unmute" : "voiceMode.mute")}
          title={t(muted ? "voiceMode.unmute" : "voiceMode.mute")}
          onClick={() => {
            if (muted) useVoice.setState({ handsFreeStopped: false });
            else {
              stopMic();
              useVoice.setState({ handsFreeStopped: true });
            }
          }}
          className="inline-flex size-12 items-center justify-center rounded-full border border-line bg-panel hover:bg-acc-soft"
        >
          {muted ? <MicOff aria-hidden className="size-5" /> : <Mic aria-hidden className="size-5" />}
        </button>
        <button
          type="button"
          aria-label={t("voiceMode.end")}
          title={t("voiceMode.end")}
          onClick={endConversation}
          className="inline-flex size-12 items-center justify-center rounded-full bg-rec text-white hover:opacity-90"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <p className="text-xs text-mute wrap-anywhere">{t("voiceMode.hint")}</p>
    </div>
  );
}
