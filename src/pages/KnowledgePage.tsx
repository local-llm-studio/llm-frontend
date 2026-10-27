import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ExtraInstall } from "@/components/settings/ExtraInstall";
import { errorMessage, errorText } from "@/api/client";
import {
  ACCEPT,
  type KnowledgeDoc,
  type KnowledgeStatus,
  type SourceItem,
  searchKnowledge,
  uploadDocument,
  useDeleteDocument,
  useDocuments,
  useEmbeddingModels,
  useKnowledgeStatus,
  useReindex,
} from "@/api/knowledge";
import { useProviders } from "@/api/chats";
import { type SettingsValues, useUpdateSettings } from "@/api/settings";
import type { ProviderName } from "@/api/types";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatGB, formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Pager, usePage } from "@/components/ui/Pager";

const TOP_K = [2, 4, 6, 8] as const;

/** Upload documents, index them with a local embedding model, and test what a question finds. */
export function KnowledgePage() {
  const { t } = useTranslation();
  const status = useKnowledgeStatus();
  const s = status.data;

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("knowledge.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] content-start gap-4">
          <p className="text-mute wrap-anywhere">{t("knowledge.intro")}</p>
          {status.isError && <ErrorBanner>{errorMessage(t, status.error)}</ErrorBanner>}
          {s && !s.installed && <NotInstalled status={s} />}
          {s?.installed && (
            <>
              <EmbeddingCard status={s} />
              <DocumentsCard status={s} />
              {s.embed_model && <SearchCard />}
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function NotInstalled({ status }: { status: KnowledgeStatus }) {
  const { t } = useTranslation();
  return (
    <Card className="grid gap-2">
      <CardTitle>{t("knowledge.notInstalled")}</CardTitle>
      <p className="text-[12.5px] wrap-anywhere">{t("knowledge.notInstalledBody")}</p>
      <ExtraInstall name="rag" command={status.install_command} />
      <p className="text-[12.5px] text-mute">{t("knowledge.restartAfterInstall")}</p>
    </Card>
  );
}

function EmbeddingCard({ status }: { status: KnowledgeStatus }) {
  const { t } = useTranslation();
  const providers = useProviders();
  const update = useUpdateSettings();
  const qc = useQueryClient();
  const models = useEmbeddingModels(status.embed_provider);
  const reindex = useReindex();
  const save = (changes: Partial<SettingsValues>) =>
    update.mutate(changes, { onSuccess: () => void qc.invalidateQueries({ queryKey: ["knowledge"] }) });
  const names = models.data?.map((m) => m.name) ?? [];
  const options = status.embed_model && !names.includes(status.embed_model) ? [status.embed_model, ...names] : names;

  return (
    <Card className="grid gap-2.5">
      <CardTitle>{t("knowledge.embedding")}</CardTitle>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("panel.provider")}
          <Select
            value={status.embed_provider}
            onChange={(e) => save({ "rag.embed_provider": e.target.value as ProviderName, "rag.embed_model": "" })}
          >
            {(providers.data ?? []).map((p) => (
              <option key={p.name} value={p.name}>
                {t(`providers.${p.name}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("knowledge.embedModel")}
          <Select
            className="max-w-80"
            value={status.embed_model}
            onChange={(e) => save({ "rag.embed_model": e.target.value })}
          >
            <option value="">{t("compare.chooseModel")}</option>
            {options.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("knowledge.topK")}
          <Select
            value={status.top_k}
            onChange={(e) => save({ "rag.top_k": Number(e.target.value) as SettingsValues["rag.top_k"] })}
          >
            {TOP_K.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {models.isSuccess && names.length === 0 && (
        <ErrorBanner tone="info">{t("knowledge.noEmbeddingModels", { provider: t(`providers.${status.embed_provider}`) })}</ErrorBanner>
      )}
      {models.isError && <ErrorBanner>{errorMessage(t, models.error)}</ErrorBanner>}
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("knowledge.embedHint")}</p>
      {status.stale > 0 && (
        <ErrorBanner
          tone="info"
          actions={
            <Button size="sm" disabled={reindex.isPending || !status.embed_model} onClick={() => reindex.mutate(null)}>
              {t("knowledge.reindexAll")}
            </Button>
          }
        >
          {t("knowledge.stale", { count: status.stale })}
        </ErrorBanner>
      )}
      {update.isError && <ErrorBanner>{errorMessage(t, update.error)}</ErrorBanner>}
    </Card>
  );
}

function DocumentsCard({ status }: { status: KnowledgeStatus }) {
  const { t } = useTranslation();
  const docs = useDocuments();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const ready = !!status.embed_model;
  const page = usePage(docs.data);

  const upload = async (files: FileList | File[] | null) => {
    if (!files?.length) return;
    setBusy(true);
    const problems: string[] = [];
    for (const file of Array.from(files)) {
      try {
        await uploadDocument(file);
      } catch (e) {
        problems.push(`${file.name}: ${errorMessage(t, e)}`);
      }
      void qc.invalidateQueries({ queryKey: ["knowledge"] });
    }
    setErrors(problems);
    setBusy(false);
    if (input.current) input.current.value = "";
  };

  return (
    <Card className="grid gap-2.5">
      <CardTitle>{t("knowledge.documents")}</CardTitle>
      <div
        className={cn(
          "grid place-items-center gap-2 rounded-md border border-dashed border-line px-4 py-5 text-center text-[12.5px] text-mute",
          dragging && "border-acc bg-acc-soft",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (ready) void upload(e.dataTransfer.files);
        }}
      >
        <span>{t(ready ? "knowledge.dropHint" : "knowledge.chooseModelFirst")}</span>
        <Button variant="primary" disabled={!ready || busy} onClick={() => input.current?.click()}>
          {busy ? t("knowledge.uploading") : t("knowledge.upload")}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={ACCEPT}
          aria-label={t("knowledge.upload")}
          onChange={(e) => void upload(e.target.files)}
        />
      </div>
      {errors.map((e) => (
        <ErrorBanner key={e}>{e}</ErrorBanner>
      ))}
      {docs.isError && <ErrorBanner>{errorMessage(t, docs.error)}</ErrorBanner>}
      {docs.data && !docs.data.length && <p className="text-mute">{t("knowledge.none")}</p>}
      {docs.data && docs.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full max-[899px]:min-w-[560px] text-left text-[13px]">
            <thead className="text-xs text-mute">
              <tr>
                <th className="py-1.5 pr-3 font-normal">{t("knowledge.name")}</th>
                <th className="py-1.5 pr-3 font-normal">{t("models.size")}</th>
                <th className="py-1.5 pr-3 font-normal">{t("knowledge.parts")}</th>
                <th className="py-1.5 pr-3 font-normal">{t("knowledge.status")}</th>
                <th className="py-1.5 font-normal" aria-label={t("models.actions")} />
              </tr>
            </thead>
            <tbody>
              {page.items.map((d) => (
                <DocRow key={d.id} doc={d} canIndex={ready} />
              ))}
            </tbody>
          </table>
          <Pager {...page.pager} />
        </div>
      )}
    </Card>
  );
}

function DocRow({ doc, canIndex }: { doc: KnowledgeDoc; canIndex: boolean }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const del = useDeleteDocument();
  const reindex = useReindex();
  const p = doc.progress;
  const pct = p && p.total ? Math.round((p.done / p.total) * 100) : 0;
  const size = doc.size_bytes ?? 0;
  const sizeText =
    size >= 1024 ** 3 / 10
      ? t("models.gb", { value: formatGB(size, i18n.language) })
      : t("knowledge.kb", { value: formatNumber(size / 1024, i18n.language, 0) });

  return (
    <tr className="border-t border-line align-middle">
      <td className="py-2 pr-3 wrap-anywhere">{doc.name}</td>
      <td className="py-2 pr-3 whitespace-nowrap">{sizeText}</td>
      <td className="py-2 pr-3">{doc.status === "ready" ? doc.chunk_count : "—"}</td>
      <td className="py-2 pr-3">
        {doc.status === "indexing" && (
          <div className="grid min-w-32 gap-1" role="status">
            <span className="text-xs text-mute">
              {p && p.total ? t("knowledge.indexingProgress", { done: p.done, total: p.total }) : t("knowledge.indexing")}
            </span>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <i className="block h-full bg-acc" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        {doc.status === "ready" && (doc.stale ? <Pill tone="warn">{t("knowledge.staleOne")}</Pill> : <Pill tone="ok">{t("knowledge.ready")}</Pill>)}
        {doc.status === "error" && doc.error && (
          <span role="alert" className="text-xs text-rec wrap-anywhere">
            {errorText(t, doc.error.code, doc.error.params)}
          </span>
        )}
      </td>
      <td className="py-2">
        <div className="flex flex-wrap justify-end gap-1.5">
          {doc.status !== "indexing" && (
            <Button size="sm" disabled={!canIndex || reindex.isPending} onClick={() => reindex.mutate(doc.id)}>
              {t("knowledge.reindex")}
            </Button>
          )}
          {confirm ? (
            <>
              <Button size="sm" onClick={() => setConfirm(false)}>
                {t("common.cancel")}
              </Button>
              <Button size="sm" variant="danger" disabled={del.isPending} onClick={() => del.mutate(doc.id)}>
                {t("models.confirmDelete")}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
              {t("models.delete")}
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function SearchCard() {
  const { t, i18n } = useTranslation();
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SourceItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!q.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setHits(await searchKnowledge(q.trim()));
    } catch (e) {
      setError(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="grid gap-2.5">
      <CardTitle>{t("knowledge.searchTitle")}</CardTitle>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run();
        }}
      >
        <Input
          className="max-w-lg flex-1"
          aria-label={t("knowledge.searchLabel")}
          placeholder={t("knowledge.searchPlaceholder")}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button type="submit" disabled={busy || !q.trim()}>
          {t("knowledge.searchButton")}
        </Button>
      </form>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {hits && !hits.length && <p className="text-mute">{t("knowledge.noHits")}</p>}
      {hits?.map((h) => (
        <div key={`${h.document_id}-${h.part}`} className="grid gap-1 rounded-md border border-line p-2.5">
          <div className="flex flex-wrap gap-2 text-xs text-mute">
            <span className="font-semibold text-ink">
              [{h.n}] {h.name}
            </span>
            <span>{t("knowledge.part", { n: h.part })}</span>
            <span>{t("knowledge.score", { value: formatNumber(h.score, i18n.language, 2) })}</span>
          </div>
          <div className="max-h-40 overflow-auto text-[12.5px] whitespace-pre-wrap wrap-anywhere">{h.text}</div>
        </div>
      ))}
    </Card>
  );
}
