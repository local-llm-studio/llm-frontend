import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type AIDraft, type AIMethod, BLANK_AI, type MyAI, useChatWithAI, useSaveAI } from "@/api/myai";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AvatarPicker } from "@/components/ui/Avatar";
import { useUi } from "@/stores/ui";
import { BehaviorFields, ModelFields } from "./AIFields";

const METHODS: AIMethod[] = ["finetune", "distill", "scratch"];

/** Create AI: name and how it is made → models → instructions. The result is a draft with its
 * own folder; training is added later. */
export function CreateAIWizard({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState<AIDraft>(BLANK_AI);
  const [created, setCreated] = useState<MyAI | null>(null);
  const save = useSaveAI();
  const chat = useChatWithAI();
  const { selectChat, setPage } = useUi();

  const modelsOk =
    draft.method === "scratch" ||
    (!!draft.base_model && (draft.method !== "distill" || !!draft.teacher_model));
  const canNext = step === 1 ? !!draft.name.trim() : step === 2 ? modelsOk : true;

  if (created)
    return (
      <Card className="grid gap-2 text-[12.5px]" role="region" aria-label={t("myai.created")}>
        <CardTitle>{t("myai.created")}</CardTitle>
        <p className="wrap-anywhere">{t("myai.createdFolder")}</p>
        <code className="rounded bg-code px-2 py-1 text-code-ink wrap-anywhere">{created.folder}</code>
        {created.unusable_reason && <p className="text-mute wrap-anywhere">{t(`myai.unusable.${created.unusable_reason}`)}</p>}
        {chat.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, chat.error)}</p>}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            disabled={!!created.unusable_reason || chat.isPending}
            onClick={() => chat.mutate(created.id, { onSuccess: (c) => selectChat(c.id) })}
          >
            {t("myai.openInChat")}
          </Button>
          <Button onClick={() => setPage("evals")}>{t("myai.evaluate")}</Button>
          <Button onClick={onDone}>{t("myai.close")}</Button>
        </div>
      </Card>
    );

  return (
    <Card className="grid gap-3 text-[12.5px]" role="region" aria-label={t("myai.create")}>
      <CardTitle>{t("myai.wizardTitle", { step, total: 3 })}</CardTitle>
      {step === 1 && (
        <div className="grid gap-2.5">
          <div className="flex items-end gap-3">
            <AvatarPicker name={draft.name} icon={draft.icon} onPick={(icon) => setDraft({ ...draft, icon })} />
            <label className="grid flex-1 gap-1">
              {t("myai.name")}
              <Input autoFocus value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </label>
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1 font-semibold">{t("myai.howMade")}</legend>
            {METHODS.map((m) => (
              <label
                key={m}
                className={`flex cursor-pointer items-start gap-2 rounded-md border p-2.5 ${draft.method === m ? "border-acc" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="method"
                  className="mt-0.5"
                  checked={draft.method === m}
                  onChange={() => setDraft({ ...draft, method: m, teacher_provider: null, teacher_model: null })}
                />
                <span>
                  <span className="block font-semibold">{t(`myai.methods.${m}.title`)}</span>
                  <span className="block text-mute wrap-anywhere">{t(`myai.methods.${m}.hint`)}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <p className="text-mute wrap-anywhere">{t("myai.notTrainingYet")}</p>
        </div>
      )}
      {step === 2 && <ModelFields draft={draft} setDraft={setDraft} />}
      {step === 3 && <BehaviorFields draft={draft} setDraft={setDraft} />}
      {save.isError && (
        <p role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, save.error)}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {step > 1 && <Button onClick={() => setStep(step - 1)}>{t("myai.back")}</Button>}
        {step < 3 ? (
          <Button variant="primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {t("myai.next")}
          </Button>
        ) : (
          <Button variant="primary" disabled={save.isPending} onClick={() => save.mutate({ draft }, { onSuccess: setCreated })}>
            {t("myai.createButton")}
          </Button>
        )}
        <Button onClick={onDone}>{t("common.cancel")}</Button>
      </div>
    </Card>
  );
}
