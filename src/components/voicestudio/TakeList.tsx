import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type Voice, type VoiceLang, type VoiceTake, takeAudioUrl, takeToLab, useDeleteTake, useUpdateTake, useVoiceTakes } from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

type Filter = "all" | VoiceTake["review_status"];
const REF_NAMES = ["ref_short", "ref_mid", "ref_long"] as const;
/** Silence kept around the speech when trimming (ms); a heuristic. */
const TRIM_MARGIN_MS = 200;

/** The takes of a voice: listen, check, accept or reject. The original file never changes. */
export function TakeList({ voice, onRepeat }: { voice: Voice; onRepeat: (text: string, language: VoiceLang) => void }) {
  const { t } = useTranslation();
  const takes = useVoiceTakes(voice.id);
  const [filter, setFilter] = useState<Filter>("all");
  const items = (takes.data?.items ?? []).filter((x) => filter === "all" || x.review_status === filter).slice().reverse();
  return (
    <Card className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle className="mb-0 min-w-0 flex-1">{t("voices.takes.title")}</CardTitle>
        <Select value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label={t("voices.takes.filter")}>
          {(["all", "unreviewed", "accepted", "rejected"] as const).map((f) => (
            <option key={f} value={f}>
              {t(`voices.takes.show.${f}`)}
            </option>
          ))}
        </Select>
      </div>
      {takes.error && <p className="text-rec wrap-anywhere">{errorMessage(t, takes.error)}</p>}
      {takes.data && items.length === 0 && <p className="text-mute">{t("voices.takes.none")}</p>}
      <ul className="grid gap-2">
        {items.map((take) => (
          <TakeItem key={take.id} voice={voice} take={take} onRepeat={onRepeat} />
        ))}
      </ul>
    </Card>
  );
}

function TakeItem({ voice, take, onRepeat }: { voice: Voice; take: VoiceTake; onRepeat: (text: string, language: VoiceLang) => void }) {
  const { t, i18n } = useTranslation();
  const update = useUpdateTake(voice.id);
  const del = useDeleteTake(voice.id);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(take.text);
  const [lab, setLab] = useState<string | null>(null);
  const [labError, setLabError] = useState<unknown>(null);
  const q = take.quality;
  const warnings = q.warnings ?? [];
  const tone = take.review_status === "accepted" ? "ok" : take.review_status === "rejected" ? "warn" : "default";

  const trimSilence = () => {
    const start = Math.max(0, Math.round((q.leading_silence_s ?? 0) * 1000) - TRIM_MARGIN_MS);
    const end = Math.min(take.duration_ms, take.duration_ms - Math.round((q.trailing_silence_s ?? 0) * 1000) + TRIM_MARGIN_MS);
    if (end > start) update.mutate({ id: take.id, trim_start_ms: start, trim_end_ms: end });
  };
  const toLab = (name: string) => {
    setLabError(null);
    takeToLab(voice.id, take.id, name).then((r) => setLab(r.wav), setLabError);
  };

  return (
    <li className="grid gap-1.5 rounded-md border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Pill tone={tone}>{t(`voices.takes.status.${take.review_status}`)}</Pill>
        <Pill>{t(`voices.lang.${take.language}`)}</Pill>
        <span className="text-mute">
          {formatNumber(take.duration_ms / 1000, i18n.language, 1)} s · {take.sample_rate} Hz
          {q.peak_dbfs != null && ` · ${t("voices.takes.peak", { db: q.peak_dbfs })}`}
          {q.noise_floor_dbfs != null && ` · ${t("voices.takes.noise", { db: q.noise_floor_dbfs })}`}
        </span>
      </div>
      {editing ? (
        <div className="flex flex-wrap gap-2">
          <Input value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} className="min-w-0 flex-1" aria-label={t("voices.takes.transcript")} />
          <Button
            size="sm"
            variant="primary"
            disabled={!text.trim()}
            onClick={() => update.mutate({ id: take.id, text: text.trim() }, { onSuccess: () => setEditing(false) })}
          >
            {t("voices.takes.save")}
          </Button>
        </div>
      ) : (
        <p className="whitespace-pre-wrap wrap-anywhere">{take.text}</p>
      )}
      {warnings.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {warnings.map((w) => (
            <Pill key={w} tone="warn" className="whitespace-normal wrap-anywhere">
              {t(`voices.check.${w}`, { defaultValue: w })}
            </Pill>
          ))}
        </div>
      )}
      {q.trim && (
        <span className="text-mute">
          {t("voices.takes.trimmed", {
            start: formatNumber(q.trim.start_ms / 1000, i18n.language, 2),
            end: formatNumber(q.trim.end_ms / 1000, i18n.language, 2),
          })}
        </span>
      )}
      <audio controls preload="none" src={takeAudioUrl(voice.id, take.id)} className="w-full max-w-md" aria-label={t("voices.takes.listen")} />
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant={take.review_status === "accepted" ? "primary" : "default"} onClick={() => update.mutate({ id: take.id, review_status: "accepted" })}>
          {t("voices.takes.accept")}
        </Button>
        <Button size="sm" onClick={() => update.mutate({ id: take.id, review_status: "rejected" })}>
          {t("voices.takes.reject")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => onRepeat(take.text, take.language)}>
          {t("voices.takes.again")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(!editing)}>
          {t("voices.takes.edit")}
        </Button>
        <Button size="sm" variant="ghost" onClick={trimSilence}>
          {t("voices.takes.trim")}
        </Button>
        <Button size="sm" variant="danger" onClick={() => del.mutate(take.id)}>
          {t("voices.takes.delete")}
        </Button>
      </div>
      {take.review_status === "accepted" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-mute wrap-anywhere">{t("voices.takes.toLab")}</span>
          {REF_NAMES.map((n) => (
            <Button key={n} size="sm" variant="ghost" onClick={() => toLab(n)}>
              {n}
            </Button>
          ))}
        </div>
      )}
      {lab && <p className="text-ok wrap-anywhere">{t("voices.takes.inLab", { path: lab })}</p>}
      {!!(update.error || del.error || labError) && <p className="text-rec wrap-anywhere">{errorMessage(t, update.error ?? del.error ?? labError)}</p>}
    </li>
  );
}
