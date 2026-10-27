import { Fragment, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type AnswerLang, type DatasetFileInfo, type DatasetRow, type MyAI, VIEW_PAGE, useChangeRow, useDatasetFiles, useDatasetRows } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Pager } from "@/components/ui/Pager";
import { Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { useUi } from "@/stores/ui";

const SEARCH_DELAY_MS = 300;

/** "View data" in My AI: opens the Training data page on this AI. */
export function DatasetViewerButton({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const openData = useUi((s) => s.openData);
  return (
    <Button size="sm" variant="ghost" onClick={() => openData(ai.id)}>
      {t("myai.viewer.open")}
    </Button>
  );
}

function fileLabel(t: (k: string, o?: Record<string, unknown>) => string, f: DatasetFileInfo) {
  return f.kind === "split" ? t(`myai.viewer.split.${f.name}`) : t("myai.viewer.source", { name: f.name });
}

/** A table of an AI's training data, one page at a time (the server streams the file), with
 * search and the problems prepare would drop. Rows of the source files can be corrected or
 * deleted; the prepared split is read only. */
export function DatasetBrowser({ ai }: { ai: MyAI }) {
  const { t, i18n } = useTranslation();
  const files = useDatasetFiles(ai.id, true);
  const list = files.data?.files ?? [];
  const [file, setFile] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [problems, setProblems] = useState(false);
  const [lang, setLang] = useState<AnswerLang>("");
  const [offset, setOffset] = useState(0);
  const [openLine, setOpenLine] = useState<number | null>(null);
  const current = file ?? list[0]?.name ?? null;
  // sources can be corrected row by row; the split is made from them again when training
  const editable = list.find((f) => f.name === current)?.kind === "source";

  // a new file, search or filter starts at the first page
  const restart = () => {
    setOffset(0);
    setOpenLine(null);
  };
  useEffect(() => {
    const id = setTimeout(() => {
      if (text.trim() === q) return;
      setQ(text.trim());
      restart();
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [text, q]);

  const page = useDatasetRows(ai.id, current, q, offset, problems, lang);
  const data = page.data;
  const n = (v: number) => formatNumber(v, i18n.language, 0);
  const error = files.error ?? page.error;

  return (
    <div className="grid gap-3">
      <p className="text-mute wrap-anywhere">{t("myai.viewer.description")}</p>
        {files.data && list.length === 0 && <p className="text-mute">{t("myai.viewer.noFiles")}</p>}
        {list.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex flex-wrap items-center gap-2">
              <span>{t("myai.viewer.file")}</span>
              <Select value={current ?? ""} onChange={(e) => {
                  setFile(e.target.value);
                  restart();
                }} className="max-w-full">
                {list.map((f) => (
                  <option key={f.name} value={f.name}>
                    {fileLabel(t, f)}
                  </option>
                ))}
              </Select>
            </label>
            <Input
              type="search"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t("myai.viewer.search")}
              aria-label={t("myai.viewer.search")}
              className="min-w-40 flex-1"
            />
            <Select
              value={lang}
              aria-label={t("myai.viewer.answerLang")}
              onChange={(e) => {
                setLang(e.target.value as AnswerLang);
                restart();
              }}
            >
              <option value="">{t("myai.viewer.answerLangAny")}</option>
              {(["lo", "th", "en", "other"] as const).map((l) => (
                <option key={l} value={l}>
                  {t("myai.viewer.answerIn", { lang: t(`quickTest.lang.${l}`) })}
                </option>
              ))}
            </Select>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={problems} onChange={(e) => {
                  setProblems(e.target.checked);
                  restart();
                }} />
              <span className="wrap-anywhere">{t("myai.viewer.problemsOnly")}</span>
            </label>
          </div>
        )}
        {data && (
          <div className="flex flex-wrap items-center gap-2 text-mute" aria-live="polite">
            <span>{t("myai.viewer.count", { matches: n(data.matches), total: n(data.total) })}</span>
            {Object.entries(data.problems).map(([code, count]) => (
              <Pill key={code} tone="warn" className="whitespace-normal wrap-anywhere">
                {code === "duplicate" ? t("myai.viewer.duplicates") : t(`myai.viewer.problem.${code}`)}: {n(count)}
              </Pill>
            ))}
          </div>
        )}
        {error && <p className="text-rec wrap-anywhere">{errorMessage(t, error)}</p>}
        {data && data.rows.length === 0 && <p className="text-mute">{t("myai.viewer.none")}</p>}
        {data && data.rows.length > 0 && (
          <div className="overflow-x-auto rounded-md border border-line">
            <table className="w-full min-w-[640px] border-collapse text-left text-[13px]">
              <thead className="bg-bg text-mute">
                <tr>
                  <th className="px-2 py-1.5 font-semibold">{t("myai.viewer.col.line")}</th>
                  <th className="px-2 py-1.5 font-semibold">{t("myai.viewer.col.question")}</th>
                  <th className="px-2 py-1.5 font-semibold">{t("myai.viewer.col.answer")}</th>
                  <th className="px-2 py-1.5 font-semibold">{t("myai.viewer.col.from")}</th>
                  <th className="px-2 py-1.5 font-semibold">{t("myai.viewer.col.check")}</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((row) => (
                  <Fragment key={row.line}>
                    <Row row={row} open={openLine === row.line} onToggle={() => setOpenLine(openLine === row.line ? null : row.line)} />
                    {openLine === row.line && (
                      <tr className="border-t border-line">
                        <td colSpan={5} className="px-2 py-2">
                          <Details row={row} aiId={ai.id} file={editable && current ? current : null} onGone={() => setOpenLine(null)} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && <Pager offset={data.offset} total={data.matches} size={VIEW_PAGE} onOffset={setOffset} />}
    </div>
  );
}

const lastOf = (row: DatasetRow, role: string) => [...row.messages].reverse().find((m) => m.role === role)?.content ?? "";

function ProblemPill({ row }: { row: DatasetRow }) {
  const { t } = useTranslation();
  if (!row.problem) return <Pill tone="ok">{t("myai.viewer.ok")}</Pill>;
  return (
    <Pill tone="warn" className="whitespace-normal wrap-anywhere">
      {t(`myai.viewer.problem.${row.problem}`, { line: row.duplicate_of ?? "" })}
    </Pill>
  );
}

function Row({ row, open, onToggle }: { row: DatasetRow; open: boolean; onToggle: () => void }) {
  const { t } = useTranslation();
  const kind = typeof row.meta?.source_kind === "string" ? row.meta.source_kind : null;
  const clamp = "line-clamp-2 wrap-anywhere whitespace-pre-wrap";
  return (
    <tr className="border-t border-line align-top hover:bg-bg">
      <td className="px-2 py-1.5">
        <button
          type="button"
          className="text-acc underline-offset-2 hover:underline"
          aria-expanded={open}
          aria-label={t("myai.viewer.details", { line: row.line })}
          onClick={onToggle}
        >
          {row.line}
        </button>
      </td>
      <td className="px-2 py-1.5">
        <span className={clamp}>{row.raw ?? lastOf(row, "user")}</span>
      </td>
      <td className="px-2 py-1.5">
        <span className={clamp}>{lastOf(row, "assistant")}</span>
      </td>
      <td className="px-2 py-1.5 text-mute">{kind ? t(`myai.viewer.kind.${kind}`, { defaultValue: kind }) : ""}</td>
      <td className="px-2 py-1.5">
        <ProblemPill row={row} />
      </td>
    </tr>
  );
}

function Details({ row, aiId, file, onGone }: { row: DatasetRow; aiId: string; file: string | null; onGone: () => void }) {
  const { t } = useTranslation();
  const source = typeof row.meta?.source_model === "string" ? row.meta.source_model : null;
  const [draft, setDraft] = useState<DatasetRow["messages"] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const change = useChangeRow(aiId, file ?? "");
  const canChange = !!file && row.raw === null && !row.truncated && row.messages.length > 0;
  if (draft)
    return (
      <div className="grid gap-2">
        {draft.map((m, i) => (
          <label key={i} className="grid gap-0.5">
            <span className="text-xs font-semibold text-mute">
              {["system", "user", "assistant"].includes(m.role) ? t(`myai.viewer.role.${m.role}`) : m.role}
            </span>
            <Textarea rows={m.role === "assistant" ? 4 : 2} value={m.content} onChange={(e) => setDraft(draft.map((x, j) => (j === i ? { ...x, content: e.target.value } : x)))} />
          </label>
        ))}
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="primary"
            disabled={change.isPending || draft.some((m) => !m.content.trim())}
            onClick={() => change.mutate({ line: row.line, original: row.messages, messages: draft }, { onSuccess: () => setDraft(null) })}
          >
            {t("rowEdit.save")}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
            {t("common.cancel")}
          </Button>
        </div>
        {change.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, change.error)}</p>}
      </div>
    );
  return (
    <div className="grid gap-2">
      {row.raw !== null && <pre className="rounded-md bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">{row.raw}</pre>}
      {row.messages.map((m, i) => (
        <div key={i} className="grid gap-0.5">
          <span className="text-xs font-semibold text-mute">
            {["system", "user", "assistant"].includes(m.role) ? t(`myai.viewer.role.${m.role}`) : m.role}
          </span>
          <p className="whitespace-pre-wrap wrap-anywhere">{m.content}</p>
        </div>
      ))}
      {source && <code className="text-xs text-mute wrap-anywhere">{source}</code>}
      {row.truncated && <p className="text-xs text-mute">{t("myai.viewer.truncated")}</p>}
      {canChange && (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={() => setDraft(row.messages)}>
            {t("rowEdit.edit")}
          </Button>
          {confirmDelete ? (
            <>
              <span className="text-warn">{t("rowEdit.deleteConfirm", { line: row.line })}</span>
              <Button size="sm" variant="danger" disabled={change.isPending} onClick={() => change.mutate({ line: row.line, original: row.messages }, { onSuccess: onGone })}>
                {t("rowEdit.deleteYes")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(false)}>
                {t("common.cancel")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(true)}>
              {t("rowEdit.delete")}
            </Button>
          )}
        </div>
      )}
      {change.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, change.error)}</p>}
    </div>
  );
}
