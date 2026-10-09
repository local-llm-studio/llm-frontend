import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type ConsentDraft, type Voice, type VoiceLang, useCreateVoice } from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";

const LANGS: VoiceLang[] = ["lo", "th", "en"];

/** A new voice: its name, languages and the speaker's consent (VoiceStudio_1.md, V2). */
export function CreateVoiceForm({ onDone }: { onDone: (voice: Voice | null) => void }) {
  const { t } = useTranslation();
  const create = useCreateVoice();
  const [name, setName] = useState("");
  const [languages, setLanguages] = useState<VoiceLang[]>(["lo"]);
  const [consent, setConsent] = useState<ConsentDraft>({ kind: "own", speaker_name: "", confirmed: false, date: null, note: "" });
  const set = (patch: Partial<ConsentDraft>) => setConsent({ ...consent, ...patch });
  const ok =
    name.trim() &&
    languages.length > 0 &&
    consent.speaker_name.trim() &&
    (consent.kind === "own" ? consent.confirmed : /^\d{4}-\d{2}-\d{2}$/.test(consent.date ?? ""));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    create.mutate({ name: name.trim(), languages, consent }, { onSuccess: (v) => onDone(v as Voice) });
  };

  return (
    <Card>
      <form className="grid gap-3" onSubmit={submit} aria-label={t("voices.create.title")}>
        <CardTitle>{t("voices.create.title")}</CardTitle>
        <label className="grid gap-1">
          <span>{t("voices.create.name")}</span>
          <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
        </label>
        <fieldset className="grid gap-1">
          <legend>{t("voices.create.languages")}</legend>
          <div className="flex flex-wrap gap-3">
            {LANGS.map((l) => (
              <label key={l} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={languages.includes(l)}
                  onChange={(e) => setLanguages(e.target.checked ? [...languages, l] : languages.filter((x) => x !== l))}
                />
                {t(`voices.lang.${l}`)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="grid gap-2 rounded-md border border-line p-2.5">
          <legend className="px-1 font-semibold">{t("voices.consent.title")}</legend>
          <div className="flex flex-wrap gap-3" role="radiogroup" aria-label={t("voices.consent.whose")}>
            {(["own", "other"] as const).map((k) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="radio" name="consent-kind" checked={consent.kind === k} onChange={() => set({ kind: k })} />
                <span className="wrap-anywhere">{t(`voices.consent.${k}`)}</span>
              </label>
            ))}
          </div>
          <label className="grid gap-1">
            <span>{t("voices.consent.speaker")}</span>
            <Input value={consent.speaker_name} maxLength={120} onChange={(e) => set({ speaker_name: e.target.value })} />
          </label>
          {consent.kind === "own" ? (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={consent.confirmed} onChange={(e) => set({ confirmed: e.target.checked })} />
              <span className="wrap-anywhere">{t("voices.consent.confirmOwn")}</span>
            </label>
          ) : (
            <>
              <label className="grid gap-1">
                <span>{t("voices.consent.date")}</span>
                <Input type="date" value={consent.date ?? ""} onChange={(e) => set({ date: e.target.value || null })} className="w-auto" />
              </label>
              <label className="grid gap-1">
                <span>{t("voices.consent.note")}</span>
                <Textarea rows={3} maxLength={2000} value={consent.note} onChange={(e) => set({ note: e.target.value })} />
              </label>
              <p className="text-mute wrap-anywhere">{t("voices.consent.fileLater")}</p>
            </>
          )}
        </fieldset>
        <p className="text-mute wrap-anywhere">{t("voices.privacy")}</p>
        {create.error && <p className="text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="primary" disabled={!ok || create.isPending}>
            {t("voices.create.submit")}
          </Button>
          <Button type="button" onClick={() => onDone(null)}>
            {t("voices.cancel")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
