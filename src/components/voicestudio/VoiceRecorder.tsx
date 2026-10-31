import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import {
  type SessionDifference,
  type Voice,
  type VoiceLang,
  type VoiceSession,
  startVoiceSession,
  uploadTake,
  useVoiceSessions,
} from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ScriptBank } from "@/components/voicestudio/ScriptBank";
import { ListeningTest } from "@/components/voicestudio/ListeningTest";
import { CerTest } from "@/components/voicestudio/CerTest";
import { ImportTakes } from "@/components/voicestudio/ImportTakes";
import { VoiceModels } from "@/components/voicestudio/VoiceModels";
import { TakeList } from "@/components/voicestudio/TakeList";
import { formatDateTime } from "@/lib/format";
import { type OpenMic, MicRecorder, PROCESSING, audioInputs, processingNotOff } from "@/lib/wavRecorder";

/** Level at or above this (dBFS) shows as clipping in the meter. */
const CLIP_DB = -1;
/** The meter's floor (dBFS); quieter shows as empty. */
const METER_FLOOR_DB = -60;

/** Recording sessions and takes of a voice. */
export function VoiceRecorder({ voice, tab = "record" }: { voice: Voice; tab?: "record" | "takes" | "models" | "consent" }) {
  const { t } = useTranslation();
  const sessions = useVoiceSessions(voice.id);
  const [active, setActive] = useState<{ session: VoiceSession; mic: OpenMic; differences: SessionDifference[]; rec: MicRecorder } | null>(
    null,
  );
  const [repeat, setRepeat] = useState<{ text: string; language: VoiceLang } | null>(null);
  // the microphone is released when the session ends or the page closes
  useEffect(() => () => active?.rec.close(), [active]);

  if (!voice.consent_ok) return null;
  // the parts sit in the voice page's tabs; all stay mounted (a recording goes on in another tab)
  const panel = (id: "record" | "takes" | "models") => ({
    id: `voice-tab-${id}`,
    role: "tabpanel",
    "aria-labelledby": `voice-tab-btn-${id}`,
    className: tab === id ? "grid gap-3" : "hidden",
  });
  return (
    <>
      <div {...panel("record")}>
      {active ? (
        <Recorder
          voice={voice}
          active={active}
          mic={active.rec}
          repeat={repeat}
          onEnd={() => setActive(null)}
        />
      ) : (
        <StartSession
          voice={voice}
          onStarted={(session, info, differences, rec) => setActive({ session, mic: info, differences, rec })}
        />
      )}
      <ScriptBank voice={voice} onPick={(text, language) => setRepeat({ text, language })} />
      <Card className="grid gap-2">
        <CardTitle>{t("voices.sessions.title")}</CardTitle>
        {sessions.data && sessions.data.items.length === 0 && <p className="text-mute">{t("voices.sessions.none")}</p>}
        {sessions.data && sessions.data.items.length > 0 && <SessionTable items={sessions.data.items} />}
      </Card>
      <ImportTakes voice={voice} />
      </div>
      <div {...panel("takes")}>
        <TakeList voice={voice} onRepeat={(text, language) => setRepeat({ text, language })} />
      </div>
      <div {...panel("models")}>
        <VoiceModels voice={voice} />
        <CerTest voice={voice} />
        <ListeningTest voice={voice} />
      </div>
    </>
  );
}

function WindowsChecklist() {
  const { t } = useTranslation();
  return (
    <details className="rounded-md border border-line p-2">
      <summary className="cursor-pointer font-semibold wrap-anywhere">{t("voices.windows.title")}</summary>
      <p className="mt-1 text-mute wrap-anywhere">{t("voices.windows.why")}</p>
      <ol className="mt-1 list-decimal ps-5">
        {(["s1", "s2", "s3", "s4"] as const).map((k) => (
          <li key={k} className="wrap-anywhere">
            {t(`voices.windows.${k}`)}
          </li>
        ))}
      </ol>
    </details>
  );
}

function StartSession({
  voice,
  onStarted,
}: {
  voice: Voice;
  onStarted: (s: VoiceSession, info: OpenMic, differences: SessionDifference[], rec: MicRecorder) => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [devices, setDevices] = useState<{ deviceId: string; label: string }[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [room, setRoom] = useState("");
  const [distance, setDistance] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listDevices = async () => {
    try {
      // labels are hidden until the microphone was allowed once
      const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
      probe.getTracks().forEach((tr) => tr.stop());
      const list = await audioInputs();
      setDevices(list);
      setDeviceId((d) => d || list[0]?.deviceId || "");
    } catch {
      setError(t("voices.rec.micDenied"));
    }
  };

  const start = async () => {
    setBusy(true);
    setError(null);
    const rec = new MicRecorder();
    try {
      const info = await rec.open(deviceId || null);
      const s = await startVoiceSession(voice.id, {
        device_label: info.label,
        sample_rate: info.rate,
        channels: info.channels,
        requested: info.requested,
        applied: info.applied,
        room_note: room,
        distance_note: distance,
        notes,
      });
      void qc.invalidateQueries({ queryKey: ["voices"] });
      onStarted(s, info, s.differences, rec);
    } catch (e) {
      rec.close();
      setError(e instanceof DOMException ? t("voices.rec.micDenied") : errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="grid gap-2">
      <CardTitle>{t("voices.rec.newSession")}</CardTitle>
      <WindowsChecklist />
      <div className="flex flex-wrap items-center gap-2">
        {devices.length === 0 ? (
          <Button size="sm" onClick={() => void listDevices()}>
            {t("voices.rec.chooseMic")}
          </Button>
        ) : (
          <label className="flex min-w-0 flex-wrap items-center gap-2">
            <span>{t("voices.rec.mic")}</span>
            <Select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className="max-w-full">
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || d.deviceId}
                </option>
              ))}
            </Select>
          </label>
        )}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1">
          <span>{t("voices.rec.room")}</span>
          <Input value={room} maxLength={300} onChange={(e) => setRoom(e.target.value)} placeholder={t("voices.rec.roomHint")} />
        </label>
        <label className="grid gap-1">
          <span>{t("voices.rec.distance")}</span>
          <Input value={distance} maxLength={300} onChange={(e) => setDistance(e.target.value)} placeholder={t("voices.rec.distanceHint")} />
        </label>
      </div>
      <label className="grid gap-1">
        <span>{t("voices.rec.notes")}</span>
        <Textarea rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </label>
      {error && <p className="text-rec wrap-anywhere">{error}</p>}
      <div>
        <Button variant="primary" disabled={busy} onClick={() => void start()}>
          {t("voices.rec.start")}
        </Button>
      </div>
    </Card>
  );
}

function Recorder({
  voice,
  active,
  mic,
  repeat,
  onEnd,
}: {
  voice: Voice;
  active: { session: VoiceSession; mic: OpenMic; differences: SessionDifference[] };
  mic: MicRecorder;
  repeat: { text: string; language: VoiceLang } | null;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [level, setLevel] = useState(-Infinity);
  const [clipped, setClipped] = useState(false);
  const [recording, setRecording] = useState(false);
  const [text, setText] = useState(repeat?.text ?? "");
  const [language, setLanguage] = useState<VoiceLang>(repeat?.language ?? voice.languages[0] ?? "lo");
  const [deviceChanged, setDeviceChanged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const notOff = processingNotOff(active.mic.applied);

  // "Record again" from the take list fills the sentence
  const [lastRepeat, setLastRepeat] = useState(repeat);
  if (repeat !== lastRepeat) {
    setLastRepeat(repeat);
    if (repeat) {
      setText(repeat.text);
      setLanguage(repeat.language);
    }
  }

  useEffect(
    () =>
      mic.listen(
        (db) => {
          setLevel(db);
          if (db >= CLIP_DB) setClipped(true);
        },
        () => setDeviceChanged(true),
      ),
    [mic],
  );

  const toggle = async () => {
    setError(null);
    if (!recording) {
      setClipped(false);
      mic.start();
      setRecording(true);
      return;
    }
    setRecording(false);
    const wav = mic.stop();
    if (!wav) {
      setError(t("voices.rec.nothing"));
      return;
    }
    setSaving(true);
    try {
      await uploadTake(voice.id, active.session.id, language, text.trim(), wav);
      void qc.invalidateQueries({ queryKey: ["voices"] });
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setSaving(false);
    }
  };

  const pct = Number.isFinite(level) ? Math.max(0, Math.min(100, ((level - METER_FLOOR_DB) / -METER_FLOOR_DB) * 100)) : 0;
  return (
    <Card className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <CardTitle className="mb-0 min-w-0 flex-1 wrap-anywhere">{t("voices.rec.sessionOn", { mic: active.mic.label || "?" })}</CardTitle>
        <Button size="sm" onClick={onEnd} disabled={recording}>
          {t("voices.rec.end")}
        </Button>
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        <dt className="text-mute">{t("voices.rec.rate")}</dt>
        <dd>{active.mic.rate} Hz</dd>
        {PROCESSING.map((k) => (
          <div key={k} className="contents">
            <dt className="text-mute">{t(`voices.rec.proc.${k}`)}</dt>
            <dd>{active.mic.applied[k] === false ? t("voices.rec.off") : active.mic.applied[k] === true ? t("voices.rec.on") : t("voices.rec.unknown")}</dd>
          </div>
        ))}
      </dl>
      {notOff.length > 0 && (
        <p role="alert" className="text-warn wrap-anywhere">
          {t("voices.rec.notOff", { list: notOff.map((k) => t(`voices.rec.proc.${k}`)).join(", ") })}
        </p>
      )}
      {active.differences.length > 0 && (
        <div role="alert" className="grid gap-1 rounded-md border border-warn p-2 text-warn">
          <span className="wrap-anywhere">{t("voices.rec.differs")}</span>
          <ul className="list-disc ps-5">
            {active.differences.map((d) => (
              <li key={d.field} className="wrap-anywhere">
                {t(`voices.rec.field.${d.field}`, { defaultValue: d.field })}: {d.before.join(" / ")} → {d.now}
              </li>
            ))}
          </ul>
        </div>
      )}
      {deviceChanged && (
        <p role="alert" className="text-warn wrap-anywhere">
          {t("voices.rec.deviceChanged")}
        </p>
      )}
      <div className="grid gap-1">
        <span className="text-mute">{t("voices.rec.level")}</span>
        <div
          className="h-2.5 overflow-hidden rounded-full border border-line"
          role="meter"
          aria-label={t("voices.rec.level")}
          aria-valuemin={METER_FLOOR_DB}
          aria-valuemax={0}
          aria-valuenow={Number.isFinite(level) ? Math.round(level) : METER_FLOOR_DB}
        >
          <div className={clipped ? "h-full bg-rec" : "h-full bg-ok"} style={{ width: `${pct}%` }} />
        </div>
        {clipped && <span className="text-rec">{t("voices.rec.clipping")}</span>}
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid min-w-0 flex-1 gap-1">
          <span>{t("voices.rec.sentence")}</span>
          <Textarea rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} disabled={recording} />
        </label>
        <label className="grid gap-1">
          <span>{t("voices.rec.language")}</span>
          <Select value={language} onChange={(e) => setLanguage(e.target.value as VoiceLang)} disabled={recording}>
            {voice.languages.map((l) => (
              <option key={l} value={l}>
                {t(`voices.lang.${l}`)}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <p className="text-mute wrap-anywhere">{t("voices.rec.howTo")}</p>
      {error && <p className="text-rec wrap-anywhere">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant={recording ? "danger" : "primary"} disabled={(!recording && !text.trim()) || saving} onClick={() => void toggle()}>
          {recording ? t("voices.rec.stop") : t("voices.rec.record")}
        </Button>
        {recording && <Pill tone="warn">{t("voices.rec.recording")}</Pill>}
        {saving && <span className="text-mute">{t("voices.rec.saving")}</span>}
      </div>
    </Card>
  );
}

function SessionTable({ items }: { items: VoiceSession[] }) {
  const { t, i18n } = useTranslation();
  const off = (s: VoiceSession) => PROCESSING.every((k) => s.applied[k] === false);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-140 border-collapse text-left">
        <thead className="text-mute">
          <tr>
            <th className="px-1.5 py-1 font-semibold">{t("voices.sessions.when")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.rec.mic")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.rec.rate")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.sessions.processing")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.sessions.takes")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.sessions.speech")}</th>
            <th className="px-1.5 py-1 font-semibold">{t("voices.sessions.noise")}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id} className="border-t border-line align-top">
              <td className="px-1.5 py-1">{formatDateTime(s.started_at, i18n.language)}</td>
              <td className="px-1.5 py-1 wrap-anywhere">
                {s.device_label || "?"}
                {(s.room_note || s.distance_note) && (
                  <span className="block text-mute">{[s.room_note, s.distance_note].filter(Boolean).join(" · ")}</span>
                )}
              </td>
              <td className="px-1.5 py-1">{s.sample_rate}</td>
              <td className="px-1.5 py-1">
                <Pill tone={off(s) ? "ok" : "warn"}>{off(s) ? t("voices.rec.off") : t("voices.sessions.someOn")}</Pill>
              </td>
              <td className="px-1.5 py-1">{s.takes}</td>
              <td className="px-1.5 py-1">{s.speech_dbfs_mean ?? "–"}</td>
              <td className="px-1.5 py-1">{s.noise_dbfs_mean ?? "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-1 text-mute wrap-anywhere">{t("voices.sessions.levelsHint")}</p>
    </div>
  );
}
