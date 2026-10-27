import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type RatingDraft,
  type Voice,
  type VoiceEvalInfo,
  evalAudioUrl,
  modelReferenceUrl,
  useCreateVoiceEval,
  useDecideEval,
  useFinishEval,
  useSaveRatings,
  useVoiceEvals,
  useVoiceModels,
  useVoiceScripts,
} from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { Pager, usePage } from "@/components/ui/Pager";

const DIMS = ["intelligibility", "naturalness", "similarity", "pronunciation"] as const;
const DEFAULT_COUNT = 8;

/** A blind listening session. The voice and the current Lao voice speak held-out sentences,
 * labels hidden and order shuffled; Lao listeners score; the labels show only after finishing. */
export function ListeningTest({ voice }: { voice: Voice }) {
  const { t } = useTranslation();
  const models = useVoiceModels(voice.id).data?.items ?? [];
  const scripts = (useVoiceScripts(voice.id).data?.items ?? []).filter((s) => s.approved);
  const evals = useVoiceEvals(voice.id).data?.items ?? [];
  const create = useCreateVoiceEval(voice.id);
  const [modelId, setModelId] = useState("");
  const [script, setScript] = useState("");
  const [count, setCount] = useState(DEFAULT_COUNT);
  const [openId, setOpenId] = useState<string | null>(null);
  const open = evals.find((e) => e.id === openId) ?? null;
  const page = usePage(evals);

  return (
    <Card className="grid gap-2">
      <CardTitle>{t("voices.eval.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("voices.eval.intro")}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          <span>{t("voices.eval.model")}</span>
          <Select value={modelId} onChange={(e) => setModelId(e.target.value)}>
            <option value="">{models.length ? t("voices.eval.pick") : t("voices.eval.noModel")}</option>
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {t(`voices.engine.${m.engine}`)} · {m.created_at.slice(0, 10)}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1">
          <span>{t("voices.eval.script")}</span>
          <Select value={script} onChange={(e) => setScript(e.target.value)}>
            <option value="">{scripts.length ? t("voices.eval.pick") : t("voices.eval.noScript")}</option>
            {scripts.map((s) => (
              <option key={s.name} value={s.name}>
                {s.title || s.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid w-24 gap-1">
          <span>{t("voices.eval.count")}</span>
          <Input type="number" min={1} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <Button
          size="sm"
          variant="primary"
          disabled={!modelId || !script || create.isPending}
          onClick={() => create.mutate({ model_id: modelId, script, count }, { onSuccess: (e) => setOpenId((e as VoiceEvalInfo).id) })}
        >
          {create.isPending ? t("voices.eval.making") : t("voices.eval.create")}
        </Button>
      </div>
      {create.isPending && <p className="text-mute wrap-anywhere">{t("voices.eval.makingHint")}</p>}
      {create.error && <p className="text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
      <ul className="grid gap-1">
        {page.items.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center gap-2">
            <Pill tone={e.status === "approved" ? "ok" : e.status === "rejected" ? "warn" : "default"}>{t(`voices.eval.status.${e.status}`)}</Pill>
            <EvalLabel e={e} />
            <Button size="sm" variant="ghost" onClick={() => setOpenId(openId === e.id ? null : e.id)}>
              {openId === e.id ? t("voices.scripts.close") : t("voices.open")}
            </Button>
          </li>
        ))}
      </ul>
      <Pager {...page.pager} />
      {open && <Session voice={voice} ev={open} />}
    </Card>
  );
}

function EvalLabel({ e }: { e: VoiceEvalInfo }) {
  const { t, i18n } = useTranslation();
  return (
    <span className="text-mute wrap-anywhere">
      {formatDateTime(e.created_at, i18n.language)} · {t("voices.eval.items", { count: e.items.length })} · {t("voices.eval.raters", { names: e.raters.join(", ") || "–" })}
    </span>
  );
}

function Session({ voice, ev }: { voice: Voice; ev: VoiceEvalInfo }) {
  const { t } = useTranslation();
  const save = useSaveRatings(voice.id);
  const finish = useFinishEval(voice.id);
  const decide = useDecideEval(voice.id);
  const [rater, setRater] = useState("");
  const [sheet, setSheet] = useState<Record<string, RatingDraft>>({});
  const set = (item: string, patch: Partial<RatingDraft>) => setSheet({ ...sheet, [item]: { ...sheet[item], item, ...patch } });
  const filled = Object.values(sheet).filter((r) => DIMS.some((d) => r[d] != null));
  const error = save.error ?? finish.error ?? decide.error;

  if (ev.status !== "open") return <Results voice={voice} ev={ev} onDecide={(approve) => decide.mutate({ evalId: ev.id, approve })} />;
  return (
    <div className="grid gap-2 rounded-md border border-line p-2.5">
      <p className="wrap-anywhere">{t("voices.eval.howTo")}</p>
      {ev.model_id && (
        <label className="grid gap-1">
          <span>{t("voices.eval.reference")}</span>
          <audio controls preload="none" src={modelReferenceUrl(voice.id, ev.model_id)} className="w-full max-w-md" />
        </label>
      )}
      <label className="grid gap-1">
        <span>{t("voices.eval.rater")}</span>
        <Input value={rater} maxLength={120} onChange={(e) => setRater(e.target.value)} className="max-w-xs" />
      </label>
      <ol className="grid gap-2">
        {ev.items.map((it) => (
          <li key={it.item} className="grid gap-1 rounded-md border border-line p-2" aria-label={it.item}>
            <div className="flex flex-wrap items-center gap-2">
              <code className="font-semibold">{it.item}</code>
              <span className="min-w-0 flex-1 wrap-anywhere">{it.text}</span>
            </div>
            <audio controls preload="none" src={evalAudioUrl(voice.id, ev.id, it.item)} className="w-full max-w-md" />
            <div className="flex flex-wrap gap-2">
              {DIMS.map((d) => (
                <label key={d} className="grid gap-0.5">
                  <span className="text-xs text-mute">{t(`voices.eval.dim.${d}`)}</span>
                  <Select
                    value={sheet[it.item]?.[d] ?? ""}
                    onChange={(e) => set(it.item, { [d]: e.target.value ? Number(e.target.value) : null })}
                    aria-label={`${it.item} ${t(`voices.eval.dim.${d}`)}`}
                  >
                    <option value="">–</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                </label>
              ))}
            </div>
            <div className="grid gap-1 sm:grid-cols-3">
              <Input placeholder={t("voices.eval.dropped")} value={sheet[it.item]?.dropped_or_added ?? ""} onChange={(e) => set(it.item, { dropped_or_added: e.target.value })} aria-label={`${it.item} ${t("voices.eval.dropped")}`} />
              <Input placeholder={t("voices.eval.tones")} value={sheet[it.item]?.tone_errors ?? ""} onChange={(e) => set(it.item, { tone_errors: e.target.value })} aria-label={`${it.item} ${t("voices.eval.tones")}`} />
              <Input placeholder={t("voices.eval.notes")} value={sheet[it.item]?.notes ?? ""} onChange={(e) => set(it.item, { notes: e.target.value })} aria-label={`${it.item} ${t("voices.eval.notes")}`} />
            </div>
          </li>
        ))}
      </ol>
      {error && <p className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
      {save.isSuccess && <p className="text-ok wrap-anywhere">{t("voices.eval.saved", { name: save.variables?.rater })}</p>}
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={!rater.trim() || filled.length === 0 || save.isPending}
          onClick={() => save.mutate({ evalId: ev.id, rater: rater.trim(), ratings: filled }, { onSuccess: () => setSheet({}) })}
        >
          {t("voices.eval.save")}
        </Button>
        <Button size="sm" disabled={ev.raters.length === 0 || finish.isPending} onClick={() => finish.mutate(ev.id)}>
          {t("voices.eval.finish")}
        </Button>
      </div>
      <p className="text-mute wrap-anywhere">{t("voices.eval.nextRater")}</p>
    </div>
  );
}

function Results({ voice, ev, onDecide }: { voice: Voice; ev: VoiceEvalInfo; onDecide: (approve: boolean) => void }) {
  const { t } = useTranslation();
  const s = ev.summary;
  return (
    <div className="grid gap-2 rounded-md border border-line p-2.5">
      {s && (
        <>
          <span className="wrap-anywhere">{t("voices.eval.counts", { items: s.items_in_session, raters: s.raters.length })}</span>
          <div className="overflow-x-auto">
            <table className="w-full min-w-120 border-collapse text-left">
              <thead className="text-mute">
                <tr>
                  <th className="px-1.5 py-1 font-semibold">{t("voices.eval.which")}</th>
                  {DIMS.map((d) => (
                    <th key={d} className="px-1.5 py-1 font-semibold">
                      {t(`voices.eval.dim.${d}`)}
                    </th>
                  ))}
                  <th className="px-1.5 py-1 font-semibold">{t("voices.eval.problems")}</th>
                </tr>
              </thead>
              <tbody>
                {(["voice", "current"] as const).map((label) => {
                  const e = s.engines[label];
                  if (!e) return null;
                  return (
                    <tr key={label} className="border-t border-line">
                      <td className="px-1.5 py-1 wrap-anywhere">{label === "voice" ? voice.name : t("voices.eval.current")}</td>
                      {DIMS.map((d) => (
                        <td key={d} className="px-1.5 py-1">
                          {e.scores[d]?.mean ?? "–"} <span className="text-mute">(n={e.scores[d]?.n ?? 0})</span>
                        </td>
                      ))}
                      <td className="px-1.5 py-1 wrap-anywhere">
                        {t("voices.eval.problemCounts", { words: e.with_dropped_or_added_words, tones: e.with_tone_errors })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-mute wrap-anywhere">
            {t("voices.eval.agreement")}{" "}
            {DIMS.map((d) => `${t(`voices.eval.dim.${d}`)} ${s.agreement[d]?.exact_percent ?? "–"}% (${s.agreement[d]?.pairs ?? 0})`).join(" · ")}
          </p>
          <p className="text-warn wrap-anywhere">{t("voices.eval.smallSample")}</p>
        </>
      )}
      <ul className="grid gap-0.5 text-xs text-mute">
        {ev.items.map((it) => (
          <li key={it.item} className="wrap-anywhere">
            {it.item}: {it.label === "voice" ? voice.name : t("voices.eval.current")} · {it.text}
          </li>
        ))}
      </ul>
      {ev.status === "finished" ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="primary" onClick={() => onDecide(true)}>
            {t("voices.eval.approve")}
          </Button>
          <Button size="sm" onClick={() => onDecide(false)}>
            {t("voices.eval.reject")}
          </Button>
        </div>
      ) : (
        <Pill tone={ev.status === "approved" ? "ok" : "warn"}>{t(`voices.eval.status.${ev.status}`)}</Pill>
      )}
      {ev.status === "finished" && <p className="text-mute wrap-anywhere">{t("voices.eval.approveHint")}</p>}
    </div>
  );
}
