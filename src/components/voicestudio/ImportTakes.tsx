// Recordings made outside the app (a phone's voice recorder) imported as takes: each file is one
// sentence, with the exact text that was said. The PC converts it to WAV and checks it like a
// recorded take; it then waits for your review. Nothing leaves the PC.
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type Voice, type VoiceLang, importTake } from "@/api/voices";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";

const ACCEPT = ".m4a,.mp3,.wav,.aac,.ogg,.oga,.opus,.flac,.webm,audio/*";

interface Row {
  file: File;
  url: string; // to listen before importing
  text: string;
  language: VoiceLang;
  state: "waiting" | "importing" | "done" | "failed";
  error?: string;
}

export function ImportTakes({ voice }: { voice: Voice }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const firstLang: VoiceLang = voice.languages[0] ?? "lo";
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((row, n) => (n === i ? { ...row, ...patch } : row)));
  const ready = rows.some((r) => r.state !== "done" && r.text.trim());

  const run = async () => {
    setBusy(true);
    for (const [i, row] of rows.entries()) {
      if (row.state === "done" || !row.text.trim()) continue;
      set(i, { state: "importing", error: undefined });
      try {
        await importTake(voice.id, row.language, row.text.trim(), row.file);
        set(i, { state: "done" });
      } catch (e) {
        set(i, { state: "failed", error: errorMessage(t, e) });
      }
    }
    setBusy(false);
    void qc.invalidateQueries({ queryKey: ["voices"] });
  };

  if (!voice.consent_ok) return null;
  return (
    <Card className="grid gap-2 text-[12.5px]">
      <CardTitle>{t("voiceImport.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("voiceImport.intro")}</p>
      <div>
        <Button disabled={busy} onClick={() => input.current?.click()}>
          {t("voiceImport.choose")}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="hidden"
          aria-label={t("voiceImport.choose")}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            setRows((r) => [...r.filter((x) => x.state !== "done"), ...files.map((file) => ({ file, url: URL.createObjectURL(file), text: "", language: firstLang, state: "waiting" as const }))]);
          }}
        />
      </div>
      {rows.length > 0 && (
        <ul className="grid gap-1.5">
          {rows.map((row, i) => (
            <li key={`${row.file.name}-${i}`} className="grid gap-1 rounded-md border border-line p-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold wrap-anywhere">{row.file.name}</span>
                <audio controls preload="none" src={row.url} className="h-8 max-w-64" aria-label={row.file.name} />
                <span className={row.state === "done" ? "text-ok" : row.state === "failed" ? "text-rec" : "text-mute"}>{t(`voiceImport.state.${row.state}`)}</span>
              </div>
              {row.state !== "done" && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="min-w-0 flex-1"
                    aria-label={t("voiceImport.text", { name: row.file.name })}
                    placeholder={t("voiceImport.textPlaceholder")}
                    maxLength={2000}
                    value={row.text}
                    disabled={busy}
                    onChange={(e) => set(i, { text: e.target.value })}
                  />
                  <Select value={row.language} disabled={busy} aria-label={t("voiceImport.language")} onChange={(e) => set(i, { language: e.target.value as VoiceLang })}>
                    {voice.languages.map((l) => (
                      <option key={l} value={l}>
                        {t(`voices.lang.${l}`)}
                      </option>
                    ))}
                  </Select>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRows((r) => r.filter((_, n) => n !== i))}>
                    {t("voiceImport.remove")}
                  </Button>
                </div>
              )}
              {row.error && <p className="text-rec wrap-anywhere">{row.error}</p>}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="primary" disabled={busy || !ready} onClick={() => void run()}>
            {t("voiceImport.import")}
          </Button>
          <span className="text-mute wrap-anywhere">{t("voiceImport.note")}</span>
        </div>
      )}
    </Card>
  );
}
