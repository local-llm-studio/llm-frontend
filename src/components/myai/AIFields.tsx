import { useTranslation } from "react-i18next";
import { useModels } from "@/api/chats";
import { useEvalSets } from "@/api/evals";
import { BaseModelPicker } from "@/components/myai/BaseModelPicker";
import { errorMessage } from "@/api/client";
import { type AIDraft, type TeacherProvider, useMyAIs } from "@/api/myai";
import { Input, Select, Textarea } from "@/components/ui/input";

const label = "grid gap-1";

type Props = { draft: AIDraft; setDraft: (d: AIDraft) => void; selfId?: string };

/** A model picked from what is installed in Ollama or LM Studio (or, for a teacher, My AI). */
function ModelPicker({
  title,
  provider,
  model,
  allowMyAI,
  selfId,
  onChange,
}: {
  title: string;
  provider: TeacherProvider | null;
  model: string | null;
  allowMyAI?: boolean;
  selfId?: string;
  onChange: (provider: TeacherProvider, model: string | null) => void;
}) {
  const { t } = useTranslation();
  const current = provider ?? "ollama";
  const installed = useModels(current === "myai" ? null : current);
  const ais = useMyAIs();
  const names =
    current === "myai"
      ? (ais.data?.items ?? []).filter((a) => a.id !== selfId && !a.unusable_reason).map((a) => ({ value: a.id, text: a.name }))
      : (installed.data ?? []).map((m) => ({ value: m.name, text: m.name }));
  // a saved model that is not installed any more stays visible
  const options = model && !names.some((n) => n.value === model) ? [{ value: model, text: model }, ...names] : names;

  return (
    <fieldset className="grid gap-2 rounded-xl border border-line bg-panel-2 p-3.5">
      <legend className="rounded-md bg-panel px-2 font-semibold">{title}</legend>
      <div className="flex flex-wrap gap-3">
        <label className={label}>
          {t("panel.provider")}
          <Select value={current} onChange={(e) => onChange(e.target.value as TeacherProvider, null)}>
            <option value="ollama">{t("providers.ollama")}</option>
            <option value="lmstudio">{t("providers.lmstudio")}</option>
            {allowMyAI && <option value="myai">{t("providers.myai")}</option>}
          </Select>
        </label>
        <label className={`${label} min-w-56 flex-1`}>
          {t("panel.model")}
          <Select value={model ?? ""} onChange={(e) => onChange(current, e.target.value || null)}>
            <option value="">{t("panel.selectModel")}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.text}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {installed.isError && current !== "myai" && <span className="text-rec wrap-anywhere">{errorMessage(t, installed.error)}</span>}
      {(current === "myai" ? ais.isSuccess : installed.isSuccess) && names.length === 0 && (
        <span className="text-mute wrap-anywhere">{t(current === "myai" ? "myai.noTeacherAIs" : "myai.noInstalled")}</span>
      )}
    </fieldset>
  );
}

/** Base model (fine-tune), teacher (distill), and the license note. */
export function ModelFields({ draft, setDraft, selfId }: Props) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-2.5">
      {draft.method === "scratch" ? (
        <p className="rounded-md border border-warn p-2.5 wrap-anywhere">{t("myai.scratchWarning")}</p>
      ) : (
        <fieldset className="grid gap-2 rounded-xl border border-line bg-panel-2 p-3.5">
          <legend className="rounded-md bg-panel px-2 font-semibold">{t(draft.method === "distill" ? "myai.student" : "myai.base")}</legend>
          {draft.base_provider !== "huggingface" && draft.base_model && (
            <span className="text-warn wrap-anywhere">{t("trainBase.oldBase", { model: draft.base_model })}</span>
          )}
          <BaseModelPicker
            value={draft.base_provider === "huggingface" ? (draft.base_model ?? "") : ""}
            onChange={(repo) => setDraft({ ...draft, base_provider: "huggingface", base_model: repo || null })}
          />
        </fieldset>
      )}
      {draft.method === "distill" && (
        <>
          <ModelPicker
            title={t("myai.teacher")}
            provider={draft.teacher_provider}
            model={draft.teacher_model}
            allowMyAI
            selfId={selfId}
            onChange={(p, m) => setDraft({ ...draft, teacher_provider: p, teacher_model: m })}
          />
          <p className="text-mute wrap-anywhere">{t("myai.teacherWarning")}</p>
        </>
      )}
      <label className={label}>
        {t("myai.licenseNote")}
        <Textarea
          className="h-16 resize-y"
          value={draft.license_note}
          placeholder={t("myai.licenseNotePlaceholder")}
          onChange={(e) => setDraft({ ...draft, license_note: e.target.value })}
        />
        <span className="text-mute wrap-anywhere">{t("myai.licenseHint")}</span>
      </label>
    </div>
  );
}

const MY_AI_MAX_TOKENS = 1024; // the backend's limit when the AI sets none (routers/chats.py)

/** What the AI is told and what its chats use. */
export function BehaviorFields({ draft, setDraft }: Props) {
  const { t } = useTranslation();
  const temperature = draft.params.temperature;
  const maxTokens = draft.params.max_tokens;
  // one parameter set or cleared; the others are kept
  const setParam = (key: "temperature" | "max_tokens", value: string) => {
    const rest = { ...draft.params };
    delete rest[key];
    setDraft({ ...draft, params: value === "" ? rest : { ...rest, [key]: Number(value) } });
  };
  return (
    <div className="grid gap-2.5">
      <label className={label}>
        {t("panel.systemPrompt")}
        <Textarea
          className="h-28 resize-y"
          value={draft.system_prompt}
          onChange={(e) => setDraft({ ...draft, system_prompt: e.target.value })}
        />
      </label>
      <label className={`${label} w-36`}>
        {t("myai.temperature")}
        <Input
          type="number"
          min={0}
          max={2}
          step={0.1}
          value={temperature ?? ""}
          onChange={(e) => setParam("temperature", e.target.value)}
        />
      </label>
      <label className={label}>
        {t("myai.maxTokens")}
        <Input
          type="number"
          className="w-36"
          min={16}
          max={32768}
          step={64}
          placeholder={String(MY_AI_MAX_TOKENS)}
          value={maxTokens ?? ""}
          onChange={(e) => setParam("max_tokens", e.target.value)}
        />
        <span className="text-mute wrap-anywhere">{t("myai.maxTokensHint", { tokens: MY_AI_MAX_TOKENS })}</span>
      </label>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={draft.use_knowledge} onChange={(e) => setDraft({ ...draft, use_knowledge: e.target.checked })} />
          {t("knowledge.useInChat")}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={draft.use_memory} onChange={(e) => setDraft({ ...draft, use_memory: e.target.checked })} />
          {t("memory.useInChat")}
        </label>
        <label className="flex items-center gap-1.5" title={t("train16.bankHint")}>
          <input
            type="checkbox"
            checked={draft.example_bank ?? true}
            onChange={(e) => setDraft({ ...draft, example_bank: e.target.checked })}
          />
          {t("train16.bank")}
        </label>
        <label className="flex items-center gap-1.5" title={t("myai.agentHint")}>
          <input type="checkbox" checked={draft.agent_mode} onChange={(e) => setDraft({ ...draft, agent_mode: e.target.checked })} />
          {t("agent.useInChat")}
        </label>
        <label className="flex items-center gap-1.5">
          {t("pivot.label")}
          <Select value={draft.pivot_lang} onChange={(e) => setDraft({ ...draft, pivot_lang: e.target.value as AIDraft["pivot_lang"] })}>
            <option value="">{t("pivot.off")}</option>
            <option value="en">{t("pivot.via", { lang: t("languages.en") })}</option>
            <option value="th">{t("pivot.via", { lang: t("languages.th") })}</option>
          </Select>
        </label>
      </div>
      {draft.agent_mode && <p className="text-warn wrap-anywhere">{t("myai.agentHint")}</p>}
      <EvalSetField draft={draft} setDraft={setDraft} />
    </div>
  );
}

/** The AI's evaluation set: its questions are never trained on, and versions are compared on it. */
function EvalSetField({ draft, setDraft }: Props) {
  const { t } = useTranslation();
  const sets = useEvalSets();
  return (
    <label className={label}>
      {t("myai.evalSet")}
      <Select value={draft.eval_set_id ?? ""} onChange={(e) => setDraft({ ...draft, eval_set_id: e.target.value || null })}>
        <option value="">{t("myai.evalSetNone")}</option>
        {(sets.data ?? []).map((s) => (
          <option key={s.id} value={s.id}>
            {s.name} ({s.item_count})
          </option>
        ))}
      </Select>
      <span className="text-mute wrap-anywhere">{t("myai.evalSetHint")}</span>
    </label>
  );
}
