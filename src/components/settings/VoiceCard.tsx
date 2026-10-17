import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { useVoiceStatus } from "@/api/voice";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { ModelDownload } from "@/components/voice/ModelDownload";
import { SpeakerChoice } from "@/components/settings/SpeakerChoice";
import { formatNumber } from "@/lib/format";

const SIZES = ["tiny", "base", "small", "medium", "large-v3"] as const;
const IDLE = [5, 15, 60, 0] as const;
const formGrid = "grid grid-cols-1 items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[200px_1fr]";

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
              {s}
            </option>
          ))}
        </Select>
        {w?.installed && <ModelDownload kind="whisper" />}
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
    </Card>
  );
}
