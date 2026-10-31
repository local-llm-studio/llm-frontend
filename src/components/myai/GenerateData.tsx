// Training data written by a bigger model: pick one of your chat models as the teacher, a
// topic and how many; it writes question-and-answer drafts. Nothing is training data until you
// read a draft, fix it if needed and accept it. Questions already in the data or in the AI's
// evaluation set are skipped.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useModels } from "@/api/chats";
import { errorMessage, errorText } from "@/api/client";
import { useDocuments } from "@/api/knowledge";
import { type Draft, type MyAI, useDatasetFiles, useDraftActions, useDrafts } from "@/api/myai";
import type { ProviderName } from "@/api/types";
import { CancelDownload } from "@/components/ui/CancelDownload";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Pager, usePage } from "@/components/ui/Pager";

const CHOICES_KEY = "genChoices"; // per AI: the teacher, language and number used last time

interface Choices {
  provider: ProviderName;
  model: string;
  language: string;
  count: number;
}

/** What was used last time for this AI; else its own teacher (distillation), Lao and 20. */
function firstChoices(ai: MyAI): Choices {
  const fallback: Choices = {
    provider: (ai.teacher_provider as ProviderName) ?? "lmstudio",
    model: ai.teacher_model ?? "",
    language: "lo",
    count: 20,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(CHOICES_KEY) ?? "{}")[ai.id] as Partial<Choices> | undefined;
    return { ...fallback, ...saved };
  } catch {
    return fallback; // no storage (private window): the defaults
  }
}

function saveChoices(aiId: string, choices: Choices) {
  try {
    const all = JSON.parse(localStorage.getItem(CHOICES_KEY) ?? "{}");
    localStorage.setItem(CHOICES_KEY, JSON.stringify({ ...all, [aiId]: choices }));
  } catch {
    // not kept: chosen again next time
  }
}

export function GenerateData({ ai }: { ai: MyAI }) {
  const { t } = useTranslation();
  const data = useDrafts(ai.id).data;
  const actions = useDraftActions(ai.id);
  const [first] = useState(() => firstChoices(ai));
  const [provider, setProvider] = useState<ProviderName>(first.provider);
  const [model, setModel] = useState(first.model);
  const [confirmAll, setConfirmAll] = useState(false);
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState(first.count);
  const [language, setLanguage] = useState(first.language);
  // a document of the Documents page: pairs written from its text instead of a topic
  const [documentId, setDocumentId] = useState("");
  const listedDocs = useDocuments().data;
  const documents = (Array.isArray(listedDocs) ? listedDocs : []).filter((d) => d.status === "ready" && d.chunk_count > 0);
  const listed = useModels(provider).data;
  const models = Array.isArray(listed) ? listed : []; // (a provider that is not running answers with an error)
  const job = data?.job;
  const running = job?.state === "running";
  const drafts = data?.drafts ?? [];
  const page = usePage(drafts);

  return (
    <Card className="mb-4 grid gap-2 text-[12.5px]">
      <CardTitle>{t("gen.title")}</CardTitle>
      <p className="text-mute wrap-anywhere">{t("gen.intro")}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          {t("gen.teacher")}
          <span className="flex gap-1">
            <Select value={provider} onChange={(e) => (setProvider(e.target.value as ProviderName), setModel(""))}>
              <option value="lmstudio">LM Studio</option>
              <option value="ollama">Ollama</option>
            </Select>
            <Select className="max-w-60" value={model} onChange={(e) => setModel(e.target.value)} aria-label={t("gen.model")}>
              <option value="">{t("gen.pickModel")}</option>
              {models.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </Select>
          </span>
        </label>
        <label className="grid gap-1">
          {t("gen.language")}
          <Select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="lo">ລາວ</option>
            <option value="th">ไทย</option>
            <option value="en">English</option>
          </Select>
        </label>
        <label className="grid w-24 gap-1">
          {t("gen.count")}
          <Input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value))))} />
        </label>
      </div>
      <label className="flex flex-wrap items-center gap-2" title={t("genDoc.hint")}>
        {t("genDoc.label")}
        <Select className="max-w-80" value={documentId} onChange={(e) => setDocumentId(e.target.value)}>
          <option value="">{t("genDoc.none")}</option>
          {documents.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </Select>
      </label>
      {!documentId && (
        <Textarea rows={2} value={topic} maxLength={500} onChange={(e) => setTopic(e.target.value)} placeholder={t("gen.topicPlaceholder")} aria-label={t("gen.topic")} />
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="primary"
          disabled={!model || running || actions.generate.isPending || actions.fromDocument.isPending}
          onClick={() => {
            saveChoices(ai.id, { provider, model, language, count });
            if (documentId) actions.fromDocument.mutate({ provider, model, document_id: documentId, count, language });
            else actions.generate.mutate({ provider, model, topic: topic.trim(), count, language });
          }}
        >
          {documentId ? t("genDoc.start") : topic.trim() ? t("gen.start") : t("gen.startLike")}
        </Button>
        {running && (
          <>
            <span role="status">
              {job.mode === "translate" || job.mode === "rephrase"
                ? t("rework.running", { made: job.made, count: job.count })
                : t("gen.running", { made: job.made, count: job.count })}
            </span>
            <CancelDownload url={`/api/myai/${ai.id}/drafts/cancel`} refresh={[["myai", ai.id, "drafts"]]} />
          </>
        )}
        {job && job.state !== "running" && job.dropped > 0 && <span className="text-mute">{t("gen.dropped", { count: job.dropped })}</span>}
      </div>
      <p className="text-xs text-mute wrap-anywhere">{t("gen.licenseNote")}</p>
      {job?.state === "failed" && job.error && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorText(t, job.error, { model: job.teacher })}
        </p>
      )}
      {actions.generate.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.generate.error)}</p>}
      {actions.fromDocument.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.fromDocument.error)}</p>}
      <Rework ai={ai} provider={provider} model={model} running={running} />

      {drafts.length > 0 && (
        <section className="grid gap-2" aria-label={t("gen.drafts")}>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-semibold">{t("gen.draftsCount", { count: drafts.length })}</h4>
            <span className="text-mute">{t("gen.draftsHint")}</span>
            {!running && (
              <span className="ms-auto flex flex-wrap gap-1.5">
                <Button size="sm" disabled={actions.all.isPending} onClick={() => setConfirmAll(true)}>
                  {t("gen.acceptAll")}
                </Button>
                <Button size="sm" variant="danger" disabled={actions.all.isPending} onClick={() => actions.all.mutate("reject")}>
                  {t("gen.rejectAll")}
                </Button>
              </span>
            )}
          </div>
          {confirmAll && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-warn p-2" role="alertdialog" aria-label={t("gen.acceptAll")}>
              <span className="text-warn wrap-anywhere">{t("gen.acceptAllWarn", { count: drafts.length })}</span>
              <Button size="sm" variant="primary" onClick={() => (actions.all.mutate("accept"), setConfirmAll(false))}>
                {t("gen.acceptAllYes", { count: drafts.length })}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirmAll(false)}>
                {t("common.cancel")}
              </Button>
            </div>
          )}
          {actions.all.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.all.error)}</p>}
          <ul className="grid gap-2">
            {page.items.map((d) => (
              <DraftItem key={d.id} d={d} aiId={ai.id} />
            ))}
          </ul>
          <Pager {...page.pager} />
        </section>
      )}
    </Card>
  );
}

function DraftItem({ d, aiId }: { d: Draft; aiId: string }) {
  const { t } = useTranslation();
  const { accept, reject } = useDraftActions(aiId);
  const [q, setQ] = useState(d.question);
  const [a, setA] = useState(d.answer);
  const busy = accept.isPending || reject.isPending;
  return (
    <li className="grid gap-1 rounded-md border border-line p-2">
      <Textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t("gen.question")} />
      <Textarea rows={4} value={a} onChange={(e) => setA(e.target.value)} aria-label={t("gen.answer")} />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" disabled={busy || !q.trim() || !a.trim()} onClick={() => accept.mutate({ draftId: d.id, question: q, answer: a })}>
          {t("gen.accept")}
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={() => reject.mutate(d.id)}>
          {t("gen.reject")}
        </Button>
        {d.meta.mode === "translate" && d.meta.replaces && (
          <span className="text-xs text-warn wrap-anywhere">{t("rework.replaces", { file: d.meta.replaces.file, line: d.meta.replaces.line })}</span>
        )}
        {d.meta.mode === "rephrase" && <span className="text-xs text-mute">{t("rework.rephrased")}</span>}
        <span className="text-xs text-mute wrap-anywhere">{d.meta.source_model}</span>
      </div>
    </li>
  );
}

/** The same teacher reworks rows the AI already has: answers in another language translated into
 * Lao (an accepted draft replaces its row), or other ways to ask each question (new rows). */
function Rework({ ai, provider, model, running }: { ai: MyAI; provider: string; model: string; running: boolean }) {
  const { t } = useTranslation();
  const actions = useDraftActions(ai.id);
  const files = (useDatasetFiles(ai.id, true).data?.files ?? []).filter((f) => f.kind === "source");
  const [mode, setMode] = useState<"translate" | "rephrase">("translate");
  const [file, setFile] = useState("");
  const [limit, setLimit] = useState(20);
  const chosen = file || files[0]?.name || "";
  if (!files.length) return null;
  return (
    <section className="grid gap-1.5 border-t border-line pt-2" aria-label={t("rework.title")}>
      <h4 className="font-semibold">{t("rework.title")}</h4>
      <p className="text-mute wrap-anywhere">{t(`rework.hint.${mode}`)}</p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">
          {t("rework.mode")}
          <Select value={mode} onChange={(e) => setMode(e.target.value as "translate" | "rephrase")}>
            <option value="translate">{t("rework.modes.translate")}</option>
            <option value="rephrase">{t("rework.modes.rephrase")}</option>
          </Select>
        </label>
        <label className="grid gap-1">
          {t("rework.file")}
          <Select value={chosen} onChange={(e) => setFile(e.target.value)}>
            {files.map((f) => (
              <option key={f.name} value={f.name}>
                {f.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid w-24 gap-1">
          {t("rework.limit")}
          <Input type="number" min={1} max={50} value={limit} onChange={(e) => setLimit(Math.max(1, Math.min(50, Number(e.target.value))))} />
        </label>
        <Button
          disabled={!model || running || actions.rework.isPending}
          onClick={() => actions.rework.mutate({ provider, model, mode, file: chosen, target: "lo", limit })}
        >
          {t(`rework.start.${mode}`)}
        </Button>
      </div>
      {actions.rework.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, actions.rework.error)}</p>}
    </section>
  );
}
