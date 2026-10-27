import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import {
  type DatasetOptions,
  exportDataset,
  useCorrections,
  useDeleteCorrection,
  useRateMessage,
  useReviewQueue,
  useSaveCorrection,
  useUpdateCorrection,
} from "@/api/review";
import type { Correction, CorrectionKind, ReviewQueueItem } from "@/api/types";
import { CORRECTION_KINDS, type CorrectionDraft, CorrectionEditor } from "@/components/chat/CorrectionEditor";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { useDebounced } from "@/lib/useDebounced";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import { Pager, usePage } from "@/components/ui/Pager";

type Tab = "queue" | "corrections" | "export";

const textBox = "max-h-40 overflow-auto whitespace-pre-wrap wrap-anywhere rounded-md bg-bg px-2.5 py-1.5";

/** Review answers: correct the ones rated bad, manage corrections, export training data. */
export function ReviewPage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("queue");
  const queue = useReviewQueue();

  const tabs: { id: Tab; label: string }[] = [
    { id: "queue", label: t("review.tabs.queue", { count: queue.data?.length ?? 0 }) },
    { id: "corrections", label: t("review.tabs.corrections") },
    { id: "export", label: t("review.tabs.export") },
  ];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("review.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] content-start gap-4">
        <p className="text-mute wrap-anywhere">{t("review.intro")}</p>
        <div role="tablist" aria-label={t("review.title")} className="flex flex-wrap gap-1.5">
          {tabs.map((x) => (
            <Button
              key={x.id}
              role="tab"
              aria-selected={tab === x.id}
              variant={tab === x.id ? "primary" : "default"}
              onClick={() => setTab(x.id)}
            >
              {x.label}
            </Button>
          ))}
        </div>
        <div role="tabpanel" className="grid gap-3">
          {tab === "queue" && <QueueTab items={queue.data} error={queue.error} />}
          {tab === "corrections" && <CorrectionsTab />}
          {tab === "export" && <ExportTab />}
        </div>
        </div>
      </div>
    </section>
  );
}

function OpenChat({ chatId, messageId, title }: { chatId: string | null; messageId?: string | null; title: string | null }) {
  const { t } = useTranslation();
  if (!chatId) return <span className="text-mute">{t("review.chatDeleted")}</span>;
  return (
    <button
      type="button"
      className="min-w-0 truncate text-acc underline"
      onClick={() => useUi.getState().selectChat(chatId, messageId ?? null)}
    >
      {title || t("chat.untitled")}
    </button>
  );
}

function QueueTab({ items, error }: { items?: ReviewQueueItem[]; error: unknown }) {
  const { t } = useTranslation();
  if (error) return <ErrorBanner>{errorMessage(t, error)}</ErrorBanner>;
  if (!items) return <p className="text-mute">{t("common.loading")}</p>;
  if (!items.length) return <p className="text-mute wrap-anywhere">{t("review.queueEmpty")}</p>;
  return items.map((item) => <QueueItem key={item.message.id} item={item} />);
}

function QueueItem({ item }: { item: ReviewQueueItem }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const save = useSaveCorrection();
  const rate = useRateMessage();
  const m = item.message;

  return (
    <Card className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
        <OpenChat chatId={item.chat_id} messageId={m.id} title={item.chat_title} />
        {m.model && <span className="wrap-anywhere">{m.model}</span>}
      </div>
      <div className="text-[12.5px] text-mute">{t("review.question")}</div>
      <div className={textBox}>{item.question}</div>
      <div className="text-[12.5px] text-mute">{t("review.modelAnswer")}</div>
      <div className={textBox}>{m.content}</div>
      {editing ? (
        <CorrectionEditor
          initial={{ corrected_answer: m.content, kind: "wrong_answer", note: "" }}
          saving={save.isPending}
          error={save.error ? errorMessage(t, save.error) : null}
          onSave={(d) => save.mutate({ message_id: m.id, ...d })}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={() => rate.mutate({ id: m.id, rating: null })} disabled={rate.isPending}>
            {t("review.notWrong")}
          </Button>
          <Button variant="primary" onClick={() => setEditing(true)}>
            {t("review.correct")}
          </Button>
        </div>
      )}
    </Card>
  );
}

function CorrectionsTab() {
  const { t } = useTranslation();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<CorrectionKind | "">("");
  const [adding, setAdding] = useState(false);
  const list = useCorrections(useDebounced(q, 250), kind);
  const page = usePage(list.data, `${q}|${kind}`);
  const save = useSaveCorrection();

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="search"
          className="max-w-xs flex-1"
          aria-label={t("review.search")}
          placeholder={t("review.search")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Select
          className="w-auto"
          aria-label={t("review.kind")}
          value={kind}
          onChange={(e) => setKind(e.target.value as CorrectionKind | "")}
        >
          <option value="">{t("review.allKinds")}</option>
          {CORRECTION_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`review.kinds.${k}`)}
            </option>
          ))}
        </Select>
        <span className="flex-1" />
        <Button onClick={() => setAdding(true)} disabled={adding}>
          {t("review.add")}
        </Button>
      </div>
      {adding && (
        <Card>
          <CardTitle>{t("review.addTitle")}</CardTitle>
          <CorrectionEditor
            initial={{ question: "", corrected_answer: "", kind: "wrong_answer", note: "" }}
            saving={save.isPending}
            error={save.error ? errorMessage(t, save.error) : null}
            onSave={(d) => save.mutate(d, { onSuccess: () => setAdding(false) })}
            onCancel={() => setAdding(false)}
          />
        </Card>
      )}
      {list.isError && <ErrorBanner>{errorMessage(t, list.error)}</ErrorBanner>}
      {list.data && !list.data.length && <p className="text-mute wrap-anywhere">{t("review.correctionsEmpty")}</p>}
      {page.items.map((c) => (
        <CorrectionCard key={c.id} c={c} />
      ))}
      <Pager {...page.pager} />
    </>
  );
}

function CorrectionCard({ c }: { c: Correction }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const update = useUpdateCorrection();
  const remove = useDeleteCorrection();
  const error = update.error ?? remove.error;

  const save = (d: CorrectionDraft) =>
    update.mutate({ id: c.id, patch: d }, { onSuccess: () => setEditing(false) });

  return (
    <Card className={cn("grid gap-2", !c.enabled && "opacity-70")}>
      <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
        <Pill>{t(`review.kinds.${c.kind}`)}</Pill>
        {!c.enabled && <Pill tone="warn">{t("review.off")}</Pill>}
        <OpenChat chatId={c.chat_id} messageId={c.message_id} title={c.chat_title} />
        {c.model && <span className="wrap-anywhere">{c.model}</span>}
      </div>
      {editing ? (
        <CorrectionEditor
          initial={{ question: c.question, corrected_answer: c.corrected_answer, kind: c.kind, note: c.note }}
          saving={update.isPending}
          error={update.error ? errorMessage(t, update.error) : null}
          onSave={save}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <div className="text-[12.5px] text-mute">{t("review.question")}</div>
          <div className={textBox}>{c.question}</div>
          <div className="text-[12.5px] text-mute">{t("review.correctAnswer")}</div>
          <div className={textBox}>{c.corrected_answer}</div>
          {c.original_answer && (
            <details className="text-[12.5px]">
              <summary className="cursor-pointer text-mute">{t("review.originalAnswer")}</summary>
              <div className={cn(textBox, "mt-1")}>{c.original_answer}</div>
            </details>
          )}
          {c.note && <p className="text-[12.5px] text-mute wrap-anywhere">{c.note}</p>}
        </>
      )}
      {error && !editing && (
        <p role="alert" className="text-xs text-rec wrap-anywhere">
          {errorMessage(t, error)}
        </p>
      )}
      {!editing && (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <label className="mr-auto flex items-center gap-2 text-[12.5px]">
            <input
              type="checkbox"
              checked={c.enabled}
              onChange={(e) => update.mutate({ id: c.id, patch: { enabled: e.target.checked } })}
            />
            {t("review.enabled")}
          </label>
          {confirmDelete ? (
            <>
              <Button onClick={() => setConfirmDelete(false)}>{t("common.cancel")}</Button>
              <Button variant="danger" onClick={() => remove.mutate(c.id)} disabled={remove.isPending}>
                {t("review.confirmDelete")}
              </Button>
            </>
          ) : (
            <>
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                {t("review.delete")}
              </Button>
              <Button onClick={() => setEditing(true)}>{t("review.edit")}</Button>
            </>
          )}
        </div>
      )}
    </Card>
  );
}

function ExportTab() {
  const { t } = useTranslation();
  const [opts, setOpts] = useState<DatasetOptions>({
    sources: ["corrections", "thumbs_up"],
    date_from: null,
    date_to: null,
    redact: true,
    include_system: false,
  });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ count: number } | { error: string } | null>(null);
  const set = (changes: Partial<DatasetOptions>) => setOpts({ ...opts, ...changes });
  const toggleSource = (s: DatasetOptions["sources"][number], on: boolean) =>
    set({ sources: on ? [...opts.sources, s] : opts.sources.filter((x) => x !== s) });

  const run = async () => {
    setBusy(true);
    setResult(null);
    try {
      const file = await exportDataset(opts);
      if (file.count > 0) saveFile(file);
      setResult({ count: file.count });
    } catch (e) {
      setResult({ error: errorMessage(t, e) });
    } finally {
      setBusy(false);
    }
  };

  const check = "flex items-start gap-2";
  return (
    <Card className="grid gap-3">
      <CardTitle>{t("review.export.title")}</CardTitle>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("review.export.body")}</p>
      <fieldset className="grid gap-1.5">
        <legend className="mb-1 text-[12.5px] text-mute">{t("review.export.include")}</legend>
        <label className={check}>
          <input
            type="checkbox"
            className="mt-1"
            checked={opts.sources.includes("corrections")}
            onChange={(e) => toggleSource("corrections", e.target.checked)}
          />
          {t("review.export.corrections")}
        </label>
        <label className={check}>
          <input
            type="checkbox"
            className="mt-1"
            checked={opts.sources.includes("thumbs_up")}
            onChange={(e) => toggleSource("thumbs_up", e.target.checked)}
          />
          {t("review.export.thumbsUp")}
        </label>
        <label className={check}>
          <input
            type="checkbox"
            className="mt-1"
            checked={opts.sources.includes("all_chats")}
            onChange={(e) => toggleSource("all_chats", e.target.checked)}
          />
          {t("review.export.allChats")}
        </label>
        <label className={check}>
          <input
            type="checkbox"
            className="mt-1"
            checked={opts.include_system}
            onChange={(e) => set({ include_system: e.target.checked })}
          />
          {t("review.export.includeSystem")}
        </label>
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("review.export.from")}
          <Input type="date" value={opts.date_from ?? ""} onChange={(e) => set({ date_from: e.target.value || null })} />
        </label>
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("review.export.to")}
          <Input type="date" value={opts.date_to ?? ""} onChange={(e) => set({ date_to: e.target.value || null })} />
        </label>
      </div>
      <label className={check}>
        <input type="checkbox" className="mt-1" checked={opts.redact} onChange={(e) => set({ redact: e.target.checked })} />
        {t("review.export.redact")}
      </label>
      <ErrorBanner tone="info">{t("review.export.warning")}</ErrorBanner>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={() => void run()} disabled={busy || !opts.sources.length}>
          {t("review.export.button")}
        </Button>
        {result && "count" in result && (
          <span role="status" className="text-[12.5px] text-mute">
            {result.count ? t("review.export.done", { count: result.count }) : t("review.export.nothing")}
          </span>
        )}
        {result && "error" in result && (
          <span role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {result.error}
          </span>
        )}
      </div>
    </Card>
  );
}
