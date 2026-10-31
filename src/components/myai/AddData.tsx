// Training data the user brings: question-and-answer pairs typed in by hand (manual.jsonl), or a
// file (Excel, CSV, JSONL) whose question and answer columns are picked after a look at its first
// rows. Both are checked before saving: empty rows, questions already in the data, answers longer
// than training reads, and the language of each answer.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type ColumnMap, type DataCheck, type ImportResult, type MyAI, useAddRecord, useCheckRecord, useImportFile } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Select, Textarea } from "@/components/ui/input";

const ACCEPT = ".xlsx,.csv,.jsonl";
const SHOWN_PROBLEMS = 20;

export function AddData({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  return (
    <Card className="mb-4 grid gap-3 text-[12.5px]">
      <CardTitle>{t("addData.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("addData.intro")}</p>
      <ManualEntry ai={ai} />
      <ImportFile ai={ai} />
      <p className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-mute">{t("exportData.label")}</span>
        {/* every source file in one file, to keep or edit (in Excel) and import again */}
        <a className="text-acc underline" href={`/api/myai/${ai.id}/dataset/export?format=csv`} download>
          {t("exportData.csv")}
        </a>
        <a className="text-acc underline" href={`/api/myai/${ai.id}/dataset/export?format=jsonl`} download>
          {t("exportData.jsonl")}
        </a>
      </p>
    </Card>
  );
}

/** The answers' languages and what would be left out, as the backend checked them. */
export function CheckReport({ report }: { report: DataCheck }) {
  const { t } = useTranslation();
  const { counts, languages } = report;
  const left = counts.empty + counts.invalid + counts.duplicate_file + counts.duplicate_data;
  return (
    <div className="grid gap-1" role="status">
      <p className="wrap-anywhere">
        {t("addData.reportOk", { ok: report.ok, total: report.total })}
        {left > 0 && <span className="text-warn"> · {t("addData.reportLeft", { count: left })}</span>}
      </p>
      <p className="text-mute wrap-anywhere">
        {t("addData.languages", { lo: languages.lo, th: languages.th, en: languages.en, other: languages.other })}
      </p>
      {report.ok > 0 && languages.lo < report.ok / 2 && <p className="text-warn wrap-anywhere">{t("addData.fewLao")}</p>}
      {counts.long > 0 && <p className="text-warn wrap-anywhere">{t("addData.long", { count: counts.long, limit: report.max_seq_length ?? 512 })}</p>}
      {report.problems.some((p) => p.problem !== "long") && (
        <ul className="grid max-h-40 gap-0.5 overflow-auto text-xs text-mute">
          {report.problems
            .filter((p) => p.problem !== "long")
            .slice(0, SHOWN_PROBLEMS)
            .map((p) => (
              <li key={p.row} className="wrap-anywhere">
                {t(`addData.problem.${p.problem}`, { row: p.row, of: p.of })}
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

function ManualEntry({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [warning, setWarning] = useState<DataCheck | null>(null);
  const [saved, setSaved] = useState<DataCheck | null>(null);
  const check = useCheckRecord(ai.id);
  const add = useAddRecord();
  const messages = [
    { role: "user", content: question.trim() },
    { role: "assistant", content: answer.trim() },
  ];
  const busy = check.isPending || add.isPending;

  const save = (report: DataCheck) =>
    add.mutate(
      { id: ai.id, messages, source_kind: "human", file: "manual.jsonl" },
      { onSuccess: () => (setSaved(report), setWarning(null), setQuestion(""), setAnswer("")) },
    );

  return (
    <section className="grid gap-1.5 rounded-md border border-line p-2" aria-label={t("addData.manual")}>
      <h4 className="font-semibold">{t("addData.manual")}</h4>
      <Textarea rows={2} value={question} maxLength={50_000} onChange={(e) => (setQuestion(e.target.value), setSaved(null))} placeholder={t("gen.question")} aria-label={t("gen.question")} />
      <Textarea rows={4} value={answer} maxLength={50_000} onChange={(e) => (setAnswer(e.target.value), setSaved(null))} placeholder={t("gen.answer")} aria-label={t("gen.answer")} />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant="primary"
          disabled={busy || !question.trim() || !answer.trim()}
          onClick={() =>
            check.mutate(
              { messages },
              // a question already in the data asks first; anything else is saved
              { onSuccess: (r) => (r.ok === 1 ? save(r) : setWarning(r)) },
            )
          }
        >
          {t("addData.save")}
        </Button>
        {saved && <span className="text-ok">{t("addData.savedOne")}</span>}
      </div>
      {saved && (saved.counts.long > 0 || saved.languages.lo === 0) && <CheckReport report={saved} />}
      {warning && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border border-warn p-2" role="alertdialog" aria-label={t("addData.save")}>
          <span className="text-warn wrap-anywhere">{t(`addData.problem.${warning.problems[0]?.problem ?? "invalid"}`, { row: 1 })}</span>
          {warning.counts.duplicate_data > 0 && (
            <Button size="sm" onClick={() => save(warning)}>
              {t("addData.saveAnyway")}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => setWarning(null)}>
            {t("common.cancel")}
          </Button>
        </div>
      )}
      {(check.isError || add.isError) && <p className="text-rec wrap-anywhere">{errorMessage(t, check.error ?? add.error)}</p>}
    </section>
  );
}

function ImportFile({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const [file, setFile] = useState<File | null>(null);
  const [header, setHeader] = useState(true);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [columns, setColumns] = useState<ColumnMap>({ question: -1, answer: -1, system: -1 });
  const [checked, setChecked] = useState<ImportResult | null>(null);
  const [saved, setSaved] = useState<ImportResult | null>(null);
  const run = useImportFile(ai.id);
  const table = preview?.kind === "table";
  const ready = !table || (columns.question >= 0 && columns.answer >= 0 && columns.question !== columns.answer);

  const read = (f: File, withHeader: boolean) => {
    setFile(f);
    setChecked(null);
    setSaved(null);
    run.mutate(
      { file: f, header: withHeader },
      {
        onSuccess: (r) => {
          setPreview(r);
          if (r.kind === "messages") setChecked(r);
          else setColumns({ question: r.guess?.question ?? -1, answer: r.guess?.answer ?? -1, system: r.guess?.system ?? -1 });
        },
      },
    );
  };
  const pick = (key: keyof ColumnMap, value: number) => (setColumns((c) => ({ ...c, [key]: value })), setChecked(null));

  return (
    <section className="grid gap-1.5 rounded-md border border-line p-2" aria-label={t("addData.import")}>
      <h4 className="font-semibold">{t("addData.import")}</h4>
      <p className="text-xs text-mute wrap-anywhere">{t("addData.importHint")}</p>
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="file"
          accept={ACCEPT}
          aria-label={t("addData.pickFile")}
          className="max-w-full text-xs"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) read(f, header);
            e.target.value = ""; // the same file can be picked again
          }}
        />
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={header} onChange={(e) => (setHeader(e.target.checked), file && read(file, e.target.checked))} />
          {t("addData.header")}
        </label>
      </div>

      {preview && table && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            {(["question", "answer", "system"] as const).map((key) => (
              <label key={key} className="grid gap-1">
                {t(`addData.column.${key}`)}
                <Select className="max-w-52" value={columns[key]} onChange={(e) => pick(key, Number(e.target.value))}>
                  <option value={-1}>{key === "system" ? t("addData.none") : t("addData.pickColumn")}</option>
                  {(preview.columns ?? []).map((c, i) => (
                    <option key={i} value={i}>
                      {c || t("addData.columnN", { n: i + 1 })}
                    </option>
                  ))}
                </Select>
              </label>
            ))}
          </div>
          <SampleTable preview={preview} columns={columns} />
          <p className="text-xs text-mute">{t("addData.rows", { count: preview.total })}</p>
        </>
      )}
      {preview && !table && <p className="text-mute wrap-anywhere">{t("addData.conversations", { count: preview.total })}</p>}

      {preview && (
        <div className="flex flex-wrap items-center gap-2">
          {table && (
            <Button size="sm" disabled={!ready || run.isPending || !file} onClick={() => file && run.mutate({ file, header, columns }, { onSuccess: setChecked })}>
              {t("addData.check")}
            </Button>
          )}
          {checked?.report && (
            <Button
              size="sm"
              variant="primary"
              disabled={run.isPending || !file || checked.report.ok === 0}
              onClick={() => file && run.mutate({ file, header, columns: table ? columns : undefined, save: true }, { onSuccess: (r) => (setSaved(r), setChecked(null), setPreview(null)) })}
            >
              {t("addData.saveRows", { count: checked.report.ok })}
            </Button>
          )}
        </div>
      )}
      {checked?.report && <CheckReport report={checked.report} />}
      {saved && (
        <p className="text-ok wrap-anywhere" role="status">
          {saved.saved ? t("addData.savedRows", { count: saved.saved, file: saved.file }) : t("addData.nothingSaved")}
        </p>
      )}
      {run.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, run.error)}</p>}
    </section>
  );
}

function SampleTable({ preview, columns }: { preview: ImportResult; columns: ColumnMap }) {
  const { t } = useTranslation();
  const rows = preview.sample as string[][];
  const names = preview.columns ?? [];
  const role = (i: number) => (i === columns.question ? "question" : i === columns.answer ? "answer" : i === columns.system ? "system" : null);
  if (!rows.length) return <p className="text-mute">{t("addData.noRows")}</p>;
  return (
    <div className="max-w-full overflow-auto rounded-md border border-line">
      <table className="w-full text-xs">
        <thead>
          <tr className="bg-panel text-left">
            {names.map((c, i) => (
              <th key={i} className={`px-2 py-1 font-semibold ${role(i) ? "text-acc" : ""}`}>
                {c || t("addData.columnN", { n: i + 1 })}
                {role(i) && <span className="ms-1 font-normal">({t(`addData.column.${role(i)}`)})</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => (
            <tr key={n} className="border-t border-line align-top">
              {names.map((_, i) => (
                <td key={i} className="max-w-72 px-2 py-1 wrap-anywhere">
                  <span className="line-clamp-3">{r[i] ?? ""}</span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
