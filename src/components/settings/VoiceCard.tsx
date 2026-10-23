import { X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { useVoiceStatus } from "@/api/voice";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { ModelDownload } from "@/components/voice/ModelDownload";
import { wakePhrases } from "@/components/voice/WakeListener";
import { SpeakerChoice } from "@/components/settings/SpeakerChoice";
import { ownPhrases } from "@/lib/closePhrase";
import { formatNumber } from "@/lib/format";

const SIZES = ["small", "medium", "large-v3", "lao-buzzasr"] as const;

/** Phrases as chips: add one (Enter or the button), remove one with its ×. Saved as a comma list.
 * `min`: how many must stay (the wake phrase needs one; close phrases may all go). */
function PhraseList({
  phrases,
  max,
  min,
  addLabel,
  onSave,
}: {
  phrases: string[];
  max: number;
  min: number;
  addLabel: string;
  onSave: (v: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");
  const add = () => {
    const p = draft.replace(/,/g, " ").trim();
    if (!p || phrases.some((x) => x.toLowerCase() === p.toLowerCase()) || phrases.length >= max) return;
    onSave([...phrases, p].join(", "));
    setDraft("");
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {phrases.map((p) => (
        <span key={p} className="inline-flex items-center gap-1 rounded-full border border-line bg-panel py-0.5 ps-2.5 pe-1">
          {p}
          {phrases.length > min && (
            <button
              type="button"
              aria-label={t("voice.wakeRemove", { phrase: p })}
              className="rounded-full p-0.5 text-mute hover:bg-acc-soft hover:text-ink"
              onClick={() => onSave(phrases.filter((x) => x !== p).join(", "))}
            >
              <X aria-hidden className="size-3" />
            </button>
          )}
        </span>
      ))}
      {phrases.length < max && (
        <span className="flex items-center gap-1">
          <Input
            className="w-36"
            maxLength={40}
            value={draft}
            aria-label={addLabel}
            placeholder={t("voice.wakeAddPlaceholder")}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}
          />
          <Button size="sm" aria-label={addLabel} disabled={!draft.trim()} onClick={add}>
            {t("voice.wakeAdd")}
          </Button>
        </span>
      )}
    </div>
  );
}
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

      {/* Phase 13 (rule V-1): off by default, and off stays off after a restart */}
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
        {/* not a <label>: it holds several controls (each phrase's ×, the add box) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {t("voice.wakePhrase")}
          <PhraseList phrases={wakePhrases(values["voice.wake_phrase"])} max={5} min={1} addLabel={t("voice.wakeAddLabel")} onSave={(v) => save({ "voice.wake_phrase": v })} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {t("voice.closePhrases")}
          <PhraseList phrases={ownPhrases(values["voice.close_phrases"])} max={10} min={0} addLabel={t("voice.closeAddLabel")} onSave={(v) => save({ "voice.close_phrases": v })} />
        </div>
        <span className="text-mute wrap-anywhere">{t("voice.closePhrasesHint")}</span>
        <span className="text-mute wrap-anywhere">
          {values["voice.mic_mode"] === "always" ? t("voice.wakeHandsFree") : t("voice.wakeHint")}
        </span>
      </div>
    </Card>
  );
}
