import { LoaderCircle, Mic, Pause, Square } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { farewell, isClosePhrase, sayGoodbyeAndEnd } from "@/lib/closePhrase";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useStream } from "@/stores/stream";
import { CONVERSATION_SILENCE_MS, type MicMode, useVoice } from "@/stores/voice";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { ModelDownload } from "./ModelDownload";
import { VoiceErrorText } from "./VoiceErrorText";

const LANGS = ["auto", "lo", "th", "en"] as const;

function MicIcon({ state, paused }: { state: string; paused: boolean }) {
  const cls = "size-[18px]";
  if (state === "recording") return <Square aria-hidden className={cls} fill="currentColor" />;
  if (state === "transcribing") return <LoaderCircle aria-hidden className={cn(cls, "motion-safe:animate-spin")} />;
  if (state === "listening" && paused) return <Pause aria-hidden className={cls} />;
  return <Mic aria-hidden className={cls} />;
}

/**
 * Mic button. "press" mode: click to start recording, click again to stop and send.
 * "always" mode: click once to keep listening; each pause sends what you said.
 * Ctrl+Space does the same as a click; Esc stops speech.
 */
export function MicButton({ onTranscript, className }: { onTranscript: (text: string, autoSend: boolean) => void; className?: string }) {
  const { t } = useTranslation();
  const voice = useVoice();
  const { mode: activeMode, paused, speaking, handsFreeStopped, toggleMic, stopMic, conversation } = voice;
  // the mic of wake listening (status bar) and of the small voice box (VoiceBubble) is not this
  // button's: the button stays as it is
  const bubble = conversation && voice.conversationView === "bubble";
  const elsewhere = activeMode === "wake" || bubble;
  const mic = elsewhere ? "idle" : voice.mic;
  const needsGesture = elsewhere ? false : voice.needsGesture;
  const values = useSettings().data?.values;
  const lang = values?.["voice.language"] ?? "auto";
  const autoSend = values?.["voice.auto_send"] ?? true;
  // a voice conversation listens hands-free whatever the saved mode is (nothing is saved)
  // (a bubble conversation keeps its own mic: see VoiceBubble)
  const full = conversation && voice.conversationView === "full";
  const mode: MicMode = full ? "always" : (values?.["voice.mic_mode"] ?? "press");

  const toggle = () => {
    // a press while the small voice box runs closes it and uses the mic here
    if (useVoice.getState().conversation && useVoice.getState().conversationView === "bubble") useVoice.getState().endConversation();
    void toggleMic({
      mode,
      lang,
      sensitivity: values?.["voice.mic_sensitivity"] ?? "medium",
      // Hands-free mode always sends; press mode follows "Send after speaking".
      onText: (text) => {
        // in a voice conversation, "bye" (or "ลาก่อน", "ພໍແລ້ວ", …) on its own ends it
        if (full && isClosePhrase(text, values?.["voice.close_phrases"])) return void sayGoodbyeAndEnd(farewell(lang, values?.["ui.language"]));
        onTranscript(text, mode === "always" || autoSend);
      },
      isBusy: () => useStream.getState().controller !== null,
      idleMinutes: values?.["voice.handsfree_idle_minutes"] ?? 10,
      bargeIn: values?.["voice.barge_in"] ?? true,
      // a voice conversation answers after a shorter pause
      ...(full ? { silenceMs: CONVERSATION_SILENCE_MS } : {}),
    });
  };

  // Desktop app: the global mic shortcut (Settings > Desktop) works like a click.
  useEffect(() => window.desktop?.onMicToggle(() => toggle()));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.code === "Space") {
        e.preventDefault();
        toggle();
      } else if (e.key === "Escape") {
        useVoice.getState().stopSpeech();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // Leaving the chat page closes the microphone.
  useEffect(
    () => () => {
      const v = useVoice.getState();
      if (!(v.conversation && v.conversationView === "bubble")) stopMic();
    },
    [stopMic],
  );

  // Hands-free: start listening by itself (on opening the chat or choosing the mode), unless the
  // user stopped it or the microphone was refused.
  const loaded = !!values;
  useEffect(() => {
    if (loaded && mode === "always" && mic === "idle" && !handsFreeStopped) toggle();
    // toggle is recreated every render; the conditions above are what matter
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, mode, mic, handsFreeStopped]);

  const always = ((elsewhere ? null : activeMode) ?? mode) === "always";
  const label =
    needsGesture
      ? t("voice.clickToStart")
      : mic === "idle"
      ? always
        ? t("voice.startListening")
        : t("voice.speak")
      : mic === "listening"
        ? paused
          ? speaking
            ? t("voice.pausedSpeaking")
            : t("voice.pausedReply")
          : t("voice.listening")
        : mic === "recording"
          ? always
            ? t("voice.hearing")
            : t("voice.stopRecording")
          : t("voice.transcribing");
  return (
    <>
    {always && (mic === "listening" || mic === "recording") && !paused && <MicMeter />}
    <Button
      onClick={toggle}
      // In hands-free mode the button stays clickable so listening can always be stopped.
      disabled={mic === "transcribing" && !always}
      // Icon only: the state and what a click does are in the accessible name and the tooltip.
      aria-label={label}
      title={`${label} · ${
        always && mic === "recording" ? t("voice.sendNow") : always && mic !== "idle" ? t("voice.stopListening") : t("voice.shortcut")
      }`}
      aria-pressed={mic !== "idle"}
      data-state={mic}
      className={cn(
        "relative size-9 p-0",
        mic === "recording" && "border-rec bg-rec text-white",
        mic === "listening" && !paused && "border-ok text-ok",
        mic === "listening" && paused && "border-line text-mute",
        mic === "transcribing" && "border-warn text-warn disabled:opacity-100",
        className,
      )}
    >
      {mic === "listening" && !paused && (
        <span aria-hidden className="absolute top-1 right-1 size-1.5 rounded-full bg-ok motion-safe:animate-pulse" />
      )}
      <MicIcon state={mic} paused={paused} />
    </Button>
    </>
  );
}

/**
 * How loud the microphone is, with a mark where speech starts to count. If the bar never passes
 * the mark while talking, the microphone is too quiet (Windows sound settings) or too far away.
 */
function MicMeter() {
  const { t } = useTranslation();
  const { micLevel, micThreshold } = useVoice();
  // Square root so quiet levels are still visible; 0.1 RMS fills the bar.
  const pos = (v: number) => Math.min(100, Math.sqrt(v / 0.1) * 100);
  return (
    <span
      role="meter"
      aria-label={t("voice.micLevel")}
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={Number(micLevel.toFixed(3))}
      title={t("voice.micLevelHint")}
      className="relative inline-block h-2 w-14 shrink-0 self-center overflow-hidden rounded-full bg-line"
    >
      <i
        className={cn("block h-full", micLevel > micThreshold ? "bg-rec" : "bg-ok")}
        style={{ width: `${pos(micLevel)}%` }}
      />
      <i aria-hidden className="absolute top-0 h-full w-0.5 bg-ink" style={{ left: `${pos(micThreshold)}%` }} />
    </span>
  );
}

/** Read-aloud speeds (the backend accepts only these). */
const SPEEDS = [0.75, 0.9, 1, 1.15, 1.3, 1.5];

/** The options row under the composer: voice language, send after speaking, read replies aloud. */
export function VoiceOptions() {
  const { t, i18n } = useTranslation();
  const values = useSettings().data?.values;
  const update = useUpdateSettings();
  if (!values) return null;
  const save = (c: Partial<SettingsValues>) => update.mutate(c);

  return (
    <div className="flex flex-wrap items-center gap-3.5 text-[12.5px] text-mute">
      <label className="flex items-center gap-1.5">
        {t("voice.language")}
        <Select
          className="px-1.5 py-0.5"
          value={values["voice.language"]}
          onChange={(e) => save({ "voice.language": e.target.value as SettingsValues["voice.language"] })}
        >
          {LANGS.map((l) => (
            <option key={l} value={l}>
              {t(`voice.langs.${l}`)}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex items-center gap-1.5">
        {t("voice.micMode")}
        <Select
          className="px-1.5 py-0.5"
          value={values["voice.mic_mode"]}
          onChange={(e) => {
            const next = e.target.value as SettingsValues["voice.mic_mode"];
            useVoice.getState().stopMic();
            // Only conversation mode may start listening by itself.
            useVoice.setState({ handsFreeStopped: next !== "always" });
            // A spoken conversation: replies are read aloud too (can be switched off again).
            save(next === "always" ? { "voice.mic_mode": next, "voice.read_aloud": true } : { "voice.mic_mode": next });
          }}
        >
          <option value="press">{t("voice.modes.press")}</option>
          <option value="always">{t("voice.modes.always")}</option>
        </Select>
      </label>
      {values["voice.mic_mode"] === "always" && (
        <label className="flex items-center gap-1.5">
          {t("voice.sensitivity")}
          <Select
            className="px-1.5 py-0.5"
            value={values["voice.mic_sensitivity"] ?? "medium"}
            onChange={(e) => {
              // The detector reads the level when listening starts, so restart it.
              useVoice.getState().stopMic();
              useVoice.setState({ handsFreeStopped: false });
              save({ "voice.mic_sensitivity": e.target.value as SettingsValues["voice.mic_sensitivity"] });
            }}
          >
            <option value="low">{t("voice.sensitivities.low")}</option>
            <option value="medium">{t("voice.sensitivities.medium")}</option>
            <option value="high">{t("voice.sensitivities.high")}</option>
          </Select>
        </label>
      )}
      {values["voice.mic_mode"] === "always" && (
        <>
          <label className="flex items-center gap-1.5">
            {t("voice.idleOff")}
            <Select
              className="px-1.5 py-0.5"
              value={values["voice.handsfree_idle_minutes"] ?? 10}
              onChange={(e) =>
                save({ "voice.handsfree_idle_minutes": Number(e.target.value) as SettingsValues["voice.handsfree_idle_minutes"] })
              }
            >
              {[5, 10, 30, 0].map((m) => (
                <option key={m} value={m}>
                  {m ? t("voice.idleMinutes", { count: m }) : t("voice.idleNever")}
                </option>
              ))}
            </Select>
          </label>
          <label className="flex items-center gap-1.5" title={t("voice.bargeInHint")}>
            <input type="checkbox" checked={values["voice.barge_in"] ?? false} onChange={(e) => save({ "voice.barge_in": e.target.checked })} />
            {t("voice.bargeIn")}
          </label>
        </>
      )}
      {values["voice.mic_mode"] === "press" && (
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={values["voice.auto_send"]} onChange={(e) => save({ "voice.auto_send": e.target.checked })} />
          {t("voice.autoSend")}
        </label>
      )}
      <label className="flex items-center gap-1.5">
        <input
          type="checkbox"
          checked={values["voice.read_aloud"]}
          onChange={(e) => {
            save({ "voice.read_aloud": e.target.checked });
            if (!e.target.checked) useVoice.getState().stopSpeech();
          }}
        />
        {t("voice.readAloud")}
      </label>
      <label className="flex items-center gap-1.5" title={t("voice.speedHint")}>
        {t("voice.speed")}
        <Select
          className="px-1.5 py-0.5"
          value={String(values["voice.speed"] ?? 1)}
          onChange={(e) => save({ "voice.speed": Number(e.target.value) })}
        >
          {SPEEDS.map((s) => (
            <option key={s} value={String(s)}>
              {t("voice.speedValue", { value: formatNumber(s, i18n.language, 2) })}
            </option>
          ))}
        </Select>
      </label>
      <span>{t("voice.escHint")}</span>
      {update.isError && (
        <span role="alert" className="basis-full text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </span>
      )}
    </div>
  );
}

/** Voice errors above the composer, each with a fix where there is one. */
export function VoiceBanner() {
  const { t } = useTranslation();
  const { error, clearError, idleStopped, fellBack, unclearAt, conversation } = useVoice();
  if (!error && fellBack)
    return (
      <ErrorBanner
        tone="info"
        actions={
          <Button size="sm" onClick={() => useVoice.setState({ fellBack: null })}>
            {t("common.dismiss")}
          </Button>
        }
      >
        {t("voice.fellBack", { why: t(`voice.fellBackWhy.${fellBack}`, { defaultValue: t("voice.fellBackWhy.other") }) })}
      </ErrorBanner>
    );
  if (!error && unclearAt && !conversation)
    // a garbled transcript was not put in the message box
    return (
      <ErrorBanner
        tone="info"
        actions={
          <Button size="sm" onClick={() => useVoice.setState({ unclearAt: null })}>
            {t("common.dismiss")}
          </Button>
        }
      >
        {t("voiceMode.unclear")}
      </ErrorBanner>
    );
  if (!error && idleStopped)
    return (
      <ErrorBanner
        tone="info"
        actions={
          <Button size="sm" onClick={() => useVoice.setState({ idleStopped: null })}>
            {t("common.dismiss")}
          </Button>
        }
      >
        {t("voice.idleStopped", { count: idleStopped })}
      </ErrorBanner>
    );
  if (!error) return null;
  const dismiss = (
    <Button size="sm" onClick={clearError}>
      {t("common.dismiss")}
    </Button>
  );
  if (error.code === "VOICE_EXTRA_MISSING" || error.code === "TTS_UROMAN_REQUIRED")
    // the app installs the speech parts itself (its own Python); the command is there for experts
    return (
      <ErrorBanner tone="info" actions={dismiss}>
        <VoiceErrorText error={error} hideCommand />
        <div className="mt-1.5">
          <ExtraInstall name="voice" command={typeof error.params.command === "string" ? error.params.command : undefined} />
        </div>
      </ErrorBanner>
    );
  return (
    <ErrorBanner
      tone={error.code === "VOICE_MODEL_MISSING" ? "info" : "error"}
      actions={
        error.code === "VOICE_MODEL_MISSING" ? (
          <>
            <ModelDownload kind={(error.params.kind as "whisper" | "tts") ?? "whisper"} />
            {dismiss}
          </>
        ) : (
          dismiss
        )
      }
    >
      <VoiceErrorText error={error} />
    </ErrorBanner>
  );
}
