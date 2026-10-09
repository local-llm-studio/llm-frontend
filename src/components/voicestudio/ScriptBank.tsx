import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type Voice,
  type VoiceLang,
  type VoiceScript,
  useAddScript,
  useApproveScript,
  useDeleteScript,
  useScriptDetail,
  useVoiceScripts,
} from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

/** A safe list name from a file name ("Lao everyday.txt" → "Lao_everyday"). */
const nameFrom = (file: string) =>
  file
    .replace(/\.[^.]*$/, "")
    .replace(/[^A-Za-z0-9_-]+/g, "_")
    .slice(0, 60) || "script";

/** Sentence lists to read (VoiceStudio_1.md V3). A Lao list must be written by the user or
 * approved by a Lao reader before it is read. */
export function ScriptBank({ voice, onPick }: { voice: Voice; onPick: (text: string, language: VoiceLang) => void }) {
  const { t } = useTranslation();
  const scripts = useVoiceScripts(voice.id);
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const items = scripts.data?.items ?? [];
  return (
    <Card className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle className="mb-0 min-w-0 flex-1">{t("voices.scripts.title")}</CardTitle>
        {!adding && (
          <Button size="sm" onClick={() => setAdding(true)}>
            {t("voices.scripts.add")}
          </Button>
        )}
      </div>
      {adding && <AddScript voice={voice} onDone={() => setAdding(false)} />}
      {scripts.data && items.length === 0 && !adding && <p className="text-mute">{t("voices.scripts.none")}</p>}
      <ul className="grid gap-2">
        {items.map((s) => (
          <ScriptItem key={s.name} voice={voice} script={s} open={open === s.name} onOpen={() => setOpen(open === s.name ? null : s.name)} onPick={onPick} />
        ))}
      </ul>
    </Card>
  );
}

function AddScript({ voice, onDone }: { voice: Voice; onDone: () => void }) {
  const { t } = useTranslation();
  const add = useAddScript(voice.id);
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<VoiceLang>(voice.languages[0] ?? "lo");
  const [text, setText] = useState("");
  const [mine, setMine] = useState(true);
  const [reviewer, setReviewer] = useState("");
  const load = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setText(await file.text());
    if (!name) setName(nameFrom(file.name));
  };
  const ok = /^[A-Za-z0-9_-]{1,60}$/.test(name) && text.trim().length > 0;
  return (
    <div className="grid gap-2 rounded-md border border-line p-2.5">
      <label className="flex flex-wrap items-center gap-2">
        <span>{t("voices.scripts.file")}</span>
        <input type="file" accept=".txt,text/plain" onChange={(e) => void load(e)} />
      </label>
      <label className="grid gap-1">
        <span>{t("voices.scripts.text")}</span>
        <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2">
        <label className="grid min-w-0 flex-1 gap-1">
          <span>{t("voices.scripts.name")}</span>
          <Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="lao_everyday" />
        </label>
        <label className="grid gap-1">
          <span>{t("voices.rec.language")}</span>
          <Select value={language} onChange={(e) => setLanguage(e.target.value as VoiceLang)}>
            {voice.languages.map((l) => (
              <option key={l} value={l}>
                {t(`voices.lang.${l}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <div className="flex flex-wrap gap-3" role="radiogroup" aria-label={t("voices.scripts.source")}>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="script-source" checked={mine} onChange={() => setMine(true)} />
          <span className="wrap-anywhere">{t("voices.scripts.mine")}</span>
        </label>
        <label className="flex items-center gap-1.5">
          <input type="radio" name="script-source" checked={!mine} onChange={() => setMine(false)} />
          <span className="wrap-anywhere">{t("voices.scripts.other")}</span>
        </label>
      </div>
      {!mine && language === "lo" && (
        <label className="grid gap-1">
          <span className="wrap-anywhere">{t("voices.scripts.reviewer")}</span>
          <Input value={reviewer} maxLength={120} onChange={(e) => setReviewer(e.target.value)} />
        </label>
      )}
      {language === "lo" && <p className="text-mute wrap-anywhere">{t("voices.scripts.laoRule")}</p>}
      {add.error && <p className="text-rec wrap-anywhere">{errorMessage(t, add.error)}</p>}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" disabled={!ok || add.isPending} onClick={() => add.mutate({ name, language, text, writtenByMe: mine, reviewer }, { onSuccess: onDone })}>
          {t("voices.scripts.save")}
        </Button>
        <Button size="sm" onClick={onDone}>
          {t("voices.cancel")}
        </Button>
      </div>
    </div>
  );
}

function ScriptItem({
  voice,
  script,
  open,
  onOpen,
  onPick,
}: {
  voice: Voice;
  script: VoiceScript;
  open: boolean;
  onOpen: () => void;
  onPick: (text: string, language: VoiceLang) => void;
}) {
  const { t, i18n } = useTranslation();
  const approve = useApproveScript(voice.id);
  const del = useDeleteScript(voice.id);
  const [reviewer, setReviewer] = useState("");
  const st = script.stats;
  const marks = Object.entries(st.tone_marks);
  return (
    <li className="grid gap-1.5 rounded-md border border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        <code className="font-semibold wrap-anywhere">{script.name}</code>
        <Pill>{t(`voices.lang.${script.language}`)}</Pill>
        <Pill tone={script.approved ? "ok" : "warn"} className="whitespace-normal wrap-anywhere">
          {script.approved
            ? script.source === "mine"
              ? t("voices.scripts.byMe")
              : script.approved_by
                ? t("voices.scripts.approvedBy", { name: script.approved_by })
                : t("voices.scripts.noReview")
            : t("voices.scripts.needsReader")}
        </Pill>
      </div>
      <span className="text-mute wrap-anywhere">
        {t("voices.scripts.stats", {
          sentences: st.sentences,
          minutes: formatNumber((st.reading_seconds ?? 0) / 60, i18n.language, 1),
          cps: st.chars_per_second,
          distinct: st.distinct_characters,
        })}
      </span>
      {marks.length > 0 && (
        <span className="text-mute wrap-anywhere">
          {t("voices.scripts.toneMarks")}{" "}
          {marks.map(([code, n]) => (
            <span key={code} className="me-2 whitespace-nowrap">
              <span className="text-ink">◌{String.fromCodePoint(parseInt(code.slice(2), 16))}</span> {code} × {n}
            </span>
          ))}
        </span>
      )}
      {!script.approved && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="grid min-w-0 flex-1 gap-1">
            <span className="wrap-anywhere">{t("voices.scripts.reviewer")}</span>
            <Input value={reviewer} maxLength={120} onChange={(e) => setReviewer(e.target.value)} />
          </label>
          <Button size="sm" disabled={!reviewer.trim()} onClick={() => approve.mutate({ name: script.name, reviewer: reviewer.trim() })}>
            {t("voices.scripts.approve")}
          </Button>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Button size="sm" variant={open ? "primary" : "default"} onClick={onOpen}>
          {open ? t("voices.scripts.close") : t("voices.scripts.open")}
        </Button>
        <Button size="sm" variant="danger" onClick={() => del.mutate(script.name)}>
          {t("voices.takes.delete")}
        </Button>
      </div>
      {open && <Sentences voice={voice} script={script} onPick={onPick} />}
      {(approve.error || del.error) && <p className="text-rec wrap-anywhere">{errorMessage(t, approve.error ?? del.error)}</p>}
    </li>
  );
}

function Sentences({ voice, script, onPick }: { voice: Voice; script: VoiceScript; onPick: (text: string, language: VoiceLang) => void }) {
  const { t } = useTranslation();
  const detail = useScriptDetail(voice.id, script.name);
  const rows = detail.data?.sentences ?? [];
  const next = rows.find((r) => r.accepted === 0);
  const blocked = !script.approved; // only an unapproved Lao list
  return (
    <div className="grid gap-1.5">
      {blocked && <p className="text-warn wrap-anywhere">{t("voices.scripts.blocked")}</p>}
      {next && (
        <div>
          <Button size="sm" variant="primary" disabled={blocked} onClick={() => onPick(next.text, script.language)}>
            {t("voices.scripts.next", { n: next.index })}
          </Button>
        </div>
      )}
      <ol className="max-h-72 overflow-auto rounded-md border border-line">
        {rows.map((r) => (
          <li key={r.index} className="flex items-start gap-2 border-t border-line px-2 py-1 first:border-t-0">
            <span className="w-8 shrink-0 text-end text-mute">{r.index}</span>
            <span className="min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere">{r.text}</span>
            <span className="shrink-0 text-mute">{t("voices.scripts.done", { takes: r.takes, accepted: r.accepted })}</span>
            <Button size="sm" variant="ghost" disabled={blocked} onClick={() => onPick(r.text, script.language)} aria-label={t("voices.scripts.readN", { n: r.index })}>
              {t("voices.scripts.read")}
            </Button>
          </li>
        ))}
      </ol>
    </div>
  );
}
