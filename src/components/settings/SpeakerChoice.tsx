import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { laoSpeech, voiceSpeech } from "@/api/voice";
import { useSpeakers } from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

const LANGS = ["lo", "th", "en"] as const;
const SAMPLE: Record<(typeof LANGS)[number], string> = { lo: "ສະບາຍດີ", th: "สวัสดีครับ", en: "Hello" };

/** Settings > Voice (Voice Studio V7): which voice reads each language. Only ready voices are
 * offered; the current voice stays the fallback. */
export function SpeakerChoice() {
  const { t } = useTranslation();
  const values = useSettings().data?.values;
  const update = useUpdateSettings();
  const speakers = useSpeakers().data?.items ?? [];
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  if (!values) return null;

  const test = async (lang: (typeof LANGS)[number]) => {
    setError(null);
    setPlaying(lang);
    try {
      const wav = lang === "lo" ? (await laoSpeech(SAMPLE.lo)).wav : await voiceSpeech(SAMPLE[lang], lang);
      if (wav) {
        const url = URL.createObjectURL(wav);
        const audio = new Audio(url);
        audio.onended = () => URL.revokeObjectURL(url);
        await audio.play().catch(() => {});
      } else {
        setError(t("voice.speaker.browser"));
      }
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setPlaying(null);
    }
  };

  return (
    <div className="col-span-full grid gap-2">
      <span className="font-semibold wrap-anywhere">{t("voice.speaker.title")}</span>
      {LANGS.map((lang) => {
        const key = `voice.speaker.${lang}` as const;
        const mine = speakers.filter((s) => s.language === lang || values[key] === s.model_id);
        return (
          <div key={lang} className="flex flex-wrap items-center gap-2">
            <label className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="w-24">{t(`voices.lang.${lang}`)}</span>
              <Select
                value={values[key]}
                onChange={(e) => update.mutate({ [key]: e.target.value } as Partial<SettingsValues>)}
                aria-label={t("voice.speaker.for", { lang: t(`voices.lang.${lang}`) })}
                className="max-w-full"
              >
                <option value="">{lang === "lo" ? t("voice.speaker.defaultLao") : t("voice.speaker.defaultBrowser")}</option>
                {mine.map((s) => (
                  <option key={s.model_id} value={s.model_id}>
                    {s.voice_name} · {t(`voices.engine.${s.engine}`)}
                  </option>
                ))}
              </Select>
            </label>
            <Button size="sm" disabled={playing !== null} onClick={() => void test(lang)}>
              {playing === lang ? t("voices.models.speaking") : t("voice.speaker.test")}
            </Button>
          </div>
        );
      })}
      <p className="text-mute wrap-anywhere">{speakers.length ? t("voice.speaker.hint") : t("voice.speaker.none")}</p>
      {!!error && <p className="text-rec wrap-anywhere">{String(error)}</p>}
    </div>
  );
}
