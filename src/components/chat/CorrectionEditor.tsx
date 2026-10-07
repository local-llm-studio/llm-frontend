import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { CorrectionKind } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";

export const CORRECTION_KINDS: CorrectionKind[] = ["wrong_answer", "wrong_translation", "other"];

export interface CorrectionDraft {
  /** Only edited on the Review page; under a message the question comes from the chat. */
  question?: string;
  corrected_answer: string;
  kind: CorrectionKind;
  note: string;
}

interface Props {
  initial: CorrectionDraft;
  saving?: boolean;
  error?: string | null;
  onSave: (draft: CorrectionDraft) => void;
  onCancel: () => void;
}

/** Write the right answer for a reply the model got wrong. Used under a message and on the Review page. */
export function CorrectionEditor({ initial, saving, error, onSave, onCancel }: Props) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initial);
  const withQuestion = initial.question !== undefined;
  const valid = draft.corrected_answer.trim().length > 0 && (!withQuestion || !!draft.question?.trim());

  return (
    <div className="mt-2.5 grid gap-2 rounded-md border border-line bg-bg p-2.5">
      {withQuestion && (
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("review.question")}
          <Textarea
            autoFocus
            className="min-h-[60px] resize-y text-ink"
            value={draft.question}
            onChange={(e) => setDraft({ ...draft, question: e.target.value })}
            onKeyDown={(e) => e.key === "Escape" && onCancel()}
          />
        </label>
      )}
      <label className="grid gap-1 text-[12.5px] text-mute">
        {t("review.correctAnswer")}
        <Textarea
          autoFocus={!withQuestion}
          className="min-h-[110px] resize-y text-ink"
          value={draft.corrected_answer}
          onChange={(e) => setDraft({ ...draft, corrected_answer: e.target.value })}
          onKeyDown={(e) => e.key === "Escape" && onCancel()}
        />
      </label>
      <div className="grid gap-2 sm:grid-cols-[200px_1fr]">
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("review.kind")}
          <Select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as CorrectionKind })}>
            {CORRECTION_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`review.kinds.${k}`)}
              </option>
            ))}
          </Select>
        </label>
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("review.note")}
          <Textarea
            className="h-[34px] min-h-[34px] resize-y text-ink"
            maxLength={2000}
            placeholder={t("review.notePlaceholder")}
            value={draft.note}
            onChange={(e) => setDraft({ ...draft, note: e.target.value })}
          />
        </label>
      </div>
      <p className="text-xs text-mute">{t("review.editorHint")}</p>
      {error && (
        <p role="alert" className="text-xs text-rec wrap-anywhere">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={onCancel}>{t("common.cancel")}</Button>
        <Button variant="primary" disabled={!valid || saving} onClick={() => onSave(draft)}>
          {t("review.saveCorrection")}
        </Button>
      </div>
    </div>
  );
}
