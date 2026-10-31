import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { useVoiceStatus } from "@/api/voice";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModelDownload } from "@/components/voice/ModelDownload";
import { SpeakerChoice } from "@/components/settings/SpeakerChoice";
import { type WakeEvent, readWakeLog } from "@/components/voice/WakeListener";
import { formatDateTime, formatNumber } from "@/lib/format";

const SIZES = ["small", "medium", "large-v3", "lao-buzzasr"] as const;

/** The wake phrase, saved when the field is left (1 to 40 characters). */
function WakePhrase({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  return (
    <Input
      className="w-48"
      maxLength={40}
      value={shown}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        const v = shown.trim();
        if (v && v !== value) onSave(v);
        setDraft(null);
      }}
    />
  );
}
const IDLE = [5, 15, 60, 0] as const;
const formGrid = "settings-form";

export function VoiceCard() {
  const { t, i18n } = useTranslation();
  const values = useSettings().data?.values;
  const update = useUpdateSettings();
  const voice = useVoiceStatus().data;
  if (!values) return null;
  const w = voice?.whisper;
  const save = (c: Partial<SettingsValues>) => update.mutate(c);

  return (
    <Card className={formGrid}>
      <CardTitle className="col-span-full">{t("voice.title")}</CardTitle>
      <SpeakerChoice />
      {voice && !w?.installed && (
        <div className="col-span-full grid gap-1">
          <p className="wrap-anywhere">{t("voice.notInstalled")}</p>
          <ExtraInstall name="voice" />
        </div>
      )}

      <h4 className="settings-group">{t("settingsGroups.listen")}</h4>
      <label htmlFor="v-size" className="wrap-anywhere">
        {t("voice.size")}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <Select
          id="v-size"
          value={values["voice.whisper_model"]}
          onChange={(e) => save({ "voice.whisper_model": e.target.value as SettingsValues["voice.whisper_model"] })}
        >
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s === "lao-buzzasr" ? t("voice.laoAsr") : s}
            </option>
          ))}
        </Select>
        {w?.installed && <ModelDownload kind="whisper" />}
        {values["voice.whisper_model"] === "lao-buzzasr" && <span className="w-full text-[12.5px] text-mute wrap-anywhere">{t("voice.laoAsrHint")}</span>}
      </div>

      <label htmlFor="v-device" className="wrap-anywhere">
        {t("voice.device")}
      </label>
      <div className="grid gap-1">
        <Select
          id="v-device"
          value={values["voice.device"] ?? "auto"}
          onChange={(e) => save({ "voice.device": e.target.value as NonNullable<SettingsValues["voice.device"]> })}
        >
          {(["auto", "gpu", "cpu"] as const).map((d) => (
            <option key={d} value={d}>
              {t(`voice.devices.${d}`)}
            </option>
          ))}
        </Select>
        <span className="text-[12.5px] text-mute wrap-anywhere">{t("voice.deviceHint")}</span>
      </div>

      <span className="wrap-anywhere">{t("voice.laoVoice")}</span>
      <div>{voice?.tts?.installed ? <ModelDownload kind="tts" /> : <span className="text-mute">{t("common.notAvailable")}</span>}</div>

      <label htmlFor="v-idle" className="wrap-anywhere">
        {t("voice.idle")}
      </label>
      <Select
        id="v-idle"
        className="justify-self-start"
        value={values["voice.idle_unload_minutes"]}
        onChange={(e) => save({ "voice.idle_unload_minutes": Number(e.target.value) as SettingsValues["voice.idle_unload_minutes"] })}
      >
        {IDLE.map((m) => (
          <option key={m} value={m}>
            {m === 0 ? t("voice.never") : t("voice.minutes", { count: m })}
          </option>
        ))}
      </Select>

      <span className="wrap-anywhere">{t("voice.runningOn")}</span>
      <span className="flex flex-wrap items-center gap-2 wrap-anywhere">
        {w?.loaded ? (
          <>
            <Pill tone={w.device === "cuda" ? "ok" : "default"}>{w.device === "cuda" ? t("voice.gpu") : t("voice.cpu")}</Pill>
            {w.vram_used_mb != null && t("voice.vramUsed", { gb: formatNumber(w.vram_used_mb / 1024, i18n.language) })}
            {w.fallback_reason && t(`voice.fallback.${w.fallback_reason}`, { defaultValue: w.fallback_reason })}
          </>
        ) : (
          <span className="text-mute">{t("voice.notLoaded")}</span>
        )}
      </span>

      <h4 className="settings-group">{t("settingsGroups.wake")}</h4>
      {/* rule V-1: off by default, and off stays off after a restart */}
      <span className="wrap-anywhere">{t("voice.wake")}</span>
      <div className="grid gap-1.5">
        <label className="flex items-center gap-1.5">
          <input
            type="checkbox"
            checked={values["voice.wake_word"] === true}
            disabled={values["voice.mic_mode"] === "always"}
            onChange={(e) => save({ "voice.wake_word": e.target.checked })}
          />
          {t("voice.wakeOn")}
        </label>
        <label className="flex flex-wrap items-center gap-1.5">
          {t("voice.wakePhrase")}
          <WakePhrase value={values["voice.wake_phrase"] || "Hey"} onSave={(v) => save({ "voice.wake_phrase": v })} />
        </label>
        <label className="flex flex-wrap items-center gap-1.5">
          {t("voice.wakeLanguage")}
          <Select
            value={values["voice.wake_language"] ?? "auto"}
            onChange={(e) => save({ "voice.wake_language": e.target.value as NonNullable<SettingsValues["voice.wake_language"]> })}
          >
            <option value="auto">{t("voice.wakeLanguages.auto")}</option>
            <option value="lo">ລາວ</option>
            <option value="th">ไทย</option>
            <option value="en">English</option>
          </Select>
        </label>
        <span className="text-mute wrap-anywhere">{t("voice.wakeLanguageHint")}</span>
        <label className="flex flex-wrap items-center gap-1.5">
          {t("wake.sensitivity")}
          <Select
            value={values["voice.wake_sensitivity"] ?? "normal"}
            onChange={(e) => save({ "voice.wake_sensitivity": e.target.value as NonNullable<SettingsValues["voice.wake_sensitivity"]> })}
          >
            {(["strict", "normal", "loose"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`wake.levels.${s}`)}
              </option>
            ))}
          </Select>
        </label>
        <WakeLog />
        <span className="text-mute wrap-anywhere">
          {values["voice.mic_mode"] === "always" ? t("voice.wakeHandsFree") : t("voice.wakeHint")}
        </span>
      </div>
    </Card>
  );
}

/** What the wake listener heard lately and whether it woke the app (kept in this browser only):
 * to see when it woke by mistake and choose a stricter setting. */
function WakeLog() {
  const { t, i18n } = useTranslation();
  const [events, setEvents] = useState<WakeEvent[]>(readWakeLog);
  useEffect(() => {
    const again = () => setEvents(readWakeLog());
    window.addEventListener("wakelog", again);
    return () => window.removeEventListener("wakelog", again);
  }, []);
  const woke = events.filter((e) => e.woke).length;
  return (
    <details>
      <summary className="cursor-pointer text-mute">{t("wake.log", { woke, count: events.length })}</summary>
      {events.length === 0 ? (
        <p className="my-1 text-mute">{t("wake.logEmpty")}</p>
      ) : (
        <ul className="my-1 grid max-h-48 gap-0.5 overflow-auto text-[12px]">
          {events.map((e) => (
            <li key={e.at} className="flex gap-2">
              <span className="shrink-0 text-mute tabular-nums">{formatDateTime(new Date(e.at).toISOString(), i18n.language)}</span>
              <span className={e.woke ? "font-semibold text-warn" : "text-mute"}>{e.woke ? t("wake.woke") : t("wake.ignored")}</span>
              <span className="min-w-0 wrap-anywhere">“{e.text}”</span>
            </li>
          ))}
        </ul>
      )}
    </details>
  );
}
