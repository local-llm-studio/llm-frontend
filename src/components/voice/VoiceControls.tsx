import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useVoice } from "@/stores/voice";
import { ModelDownload } from "./ModelDownload";

const LANGS = ["auto", "lo", "th", "en"] as const;

/** Mic button with its three states (idle, recording, transcribing). Ctrl+Space toggles it. */
export function MicButton({ onTranscript }: { onTranscript: (text: string, autoSend: boolean) => void }) {
  const { t } = useTranslation();
  const { mic, toggleMic } = useVoice();
  const values = useSettings().data?.values;
  const lang = values?.["voice.language"] ?? "auto";
  const autoSend = values?.["voice.auto_send"] ?? false;

  const toggle = () => void toggleMic(lang, (text) => onTranscript(text, autoSend));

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

  const label = mic === "recording" ? t("voice.stopRecording") : mic === "transcribing" ? t("voice.transcribing") : t("voice.speak");
  return (
    <Button
      onClick={toggle}
      disabled={mic === "transcribing"}
      title={t("voice.shortcut")}
      aria-pressed={mic === "recording"}
      data-state={mic}
      className={cn(
        "min-w-[104px] font-semibold",
        mic === "recording" && "border-rec bg-rec text-white",
        mic === "transcribing" && "border-warn text-warn disabled:opacity-100",
      )}
    >
      {label}
    </Button>
  );
}

/** The options row under the composer: voice language, send after speaking, read replies aloud. */
export function VoiceOptions() {
  const { t } = useTranslation();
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
        <input type="checkbox" checked={values["voice.auto_send"]} onChange={(e) => save({ "voice.auto_send": e.target.checked })} />
        {t("voice.autoSend")}
      </label>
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
      <span>{t("voice.escHint")}</span>
    </div>
  );
}

/** Voice errors above the composer, each with a fix where there is one. */
export function VoiceBanner() {
  const { t } = useTranslation();
  const { error, clearError } = useVoice();
  if (!error) return null;
  const dismiss = (
    <Button size="sm" onClick={clearError}>
      {t("common.dismiss")}
    </Button>
  );
  const params: Record<string, unknown> = { ...error.params };
  if (typeof params.language === "string") params.language = t(`voice.langs.${params.language}`);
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
      {errorMessage(t, { ...error, params } as typeof error)}
      {error.code === "VOICE_EXTRA_MISSING" && typeof error.params.command === "string" && (
        <>
          {" "}
          <code className="rounded bg-acc-soft px-1">{error.params.command}</code>
        </>
      )}
    </ErrorBanner>
  );
}
