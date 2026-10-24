import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type Voice,
  type VoiceEngine,
  type VoiceModelInfo,
  modelReferenceUrl,
  tryVoiceModel,
  useCreateVoiceModel,
  useDeleteVoiceModel,
  useVoiceEngines,
  useVoiceModels,
  useVoiceTakes,
} from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

const ENGINES: VoiceEngine[] = ["omnivoice", "sebridge"];

/** The voice made from an accepted take (a reference clip an engine clones from). */
export function VoiceModels({ voice }: { voice: Voice }) {
  const { t, i18n } = useTranslation();
  const engines = useVoiceEngines().data;
  const models = useVoiceModels(voice.id);
  const accepted = (useVoiceTakes(voice.id).data?.items ?? []).filter((x) => x.review_status === "accepted");
  const create = useCreateVoiceModel(voice.id);
  const [engine, setEngine] = useState<VoiceEngine>("omnivoice");
  const [takeId, setTakeId] = useState("");
  const status = engines?.[engine];
  const take = accepted.find((x) => x.id === takeId);
  const length = take ? take.duration_ms / 1000 : null;
  const outside =
    length != null && status && ((status.ref_min_s != null && length < status.ref_min_s) || (status.ref_max_s != null && length > status.ref_max_s));

  return (
    <Card className="grid gap-2">
      <CardTitle>{t("voices.models.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("voices.models.intro")}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          <span>{t("voices.models.engine")}</span>
          <Select value={engine} onChange={(e) => setEngine(e.target.value as VoiceEngine)}>
            {ENGINES.map((en) => (
              <option key={en} value={en}>
                {t(`voices.engine.${en}`)}
                {engines && !engines[en]?.installed ? ` (${t("voices.models.notInstalled")})` : ""}
              </option>
            ))}
          </Select>
        </label>
        {/* a select is as wide as its longest option unless told otherwise: it would cover the button */}
        <label className="grid min-w-48 flex-1 gap-1">
          <span>{t("voices.models.take")}</span>
          <Select value={takeId} onChange={(e) => setTakeId(e.target.value)} className="w-full min-w-0">
            <option value="">{accepted.length ? t("voices.models.pickTake") : t("voices.models.noAccepted")}</option>
            {accepted.map((x) => (
              <option key={x.id} value={x.id}>
                {formatNumber(x.duration_ms / 1000, i18n.language, 1)} s · {x.text.slice(0, 60)}
              </option>
            ))}
          </Select>
        </label>
        <Button size="sm" variant="primary" disabled={!takeId || create.isPending} onClick={() => create.mutate({ engine, take_id: takeId })}>
          {t("voices.models.create")}
        </Button>
      </div>
      {status && (
        <p className="text-mute wrap-anywhere">
          {status.installed ? t("voices.models.installed") : t("voices.models.installHint")} · {status.license_note}
        </p>
      )}
      {outside && (
        <p className="text-warn wrap-anywhere">{t("voices.models.lengthRule", { min: status?.ref_min_s ?? "–", max: status?.ref_max_s ?? "–" })}</p>
      )}
      {create.error && <p className="text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
      <ul className="grid gap-2">
        {(models.data?.items ?? []).map((m) => (
          <ModelItem key={m.id} voice={voice} model={m} />
        ))}
      </ul>
    </Card>
  );
}

function ModelItem({ voice, model }: { voice: Voice; model: VoiceModelInfo }) {
  const { t, i18n } = useTranslation();
  const del = useDeleteVoiceModel(voice.id);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const tryIt = async () => {
    setBusy(true);
    setError(null);
    try {
      const blob = await tryVoiceModel(voice.id, model.id, text.trim());
      setUrl(URL.createObjectURL(blob));
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="grid gap-1.5 rounded-md border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{t(`voices.engine.${model.engine}`)}</span>
        <Pill tone={model.approved ? "ok" : "default"}>{model.approved ? t("voices.models.approved") : t("voices.models.notApproved")}</Pill>
        {model.measured.reference_seconds != null && (
          <span className="text-mute">{t("voices.models.refLength", { s: formatNumber(model.measured.reference_seconds, i18n.language, 1) })}</span>
        )}
        {(model.measured.warnings ?? []).map((w) => (
          <Pill key={w} tone="warn">
            {t(`voices.models.warn.${w}`, { defaultValue: w })}
          </Pill>
        ))}
      </div>
      <audio controls preload="none" src={modelReferenceUrl(voice.id, model.id)} className="w-full max-w-md" aria-label={t("voices.models.reference")} />
      <div className="flex flex-wrap gap-2">
        <Input value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder={t("voices.models.tryPlaceholder")} className="min-w-0 flex-1" aria-label={t("voices.models.tryText")} />
        <Button size="sm" disabled={!text.trim() || busy} onClick={() => void tryIt()}>
          {busy ? t("voices.models.speaking") : t("voices.models.try")}
        </Button>
      </div>
      {busy && <p className="text-mute wrap-anywhere">{t("voices.models.firstLoad")}</p>}
      {url && <audio controls autoPlay src={url} className="w-full max-w-md" aria-label={t("voices.models.result")} />}
      <p className="text-xs text-mute wrap-anywhere">{model.license_note}</p>
      {!!(error || del.error) && <p className="text-rec wrap-anywhere">{errorMessage(t, error ?? del.error)}</p>}
      <div>
        <Button size="sm" variant="danger" onClick={() => del.mutate(model.id)}>
          {t("voices.takes.delete")}
        </Button>
      </div>
    </li>
  );
}
