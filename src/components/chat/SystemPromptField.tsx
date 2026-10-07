import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useUpdateChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";

/**
 * Per-chat system prompt. Saves when the field loses focus, with Ctrl+Enter, or with the Save
 * button that appears while there are unsaved changes; "Saved" confirms it.
 */
export function SystemPromptField({ chatId, value }: { chatId: string; value: string }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chatId);
  const [draft, setDraft] = useState(value);
  const [saved, setSaved] = useState(false);
  // The last value known to be on the server (the prop updates after the chat refetches).
  const [base, setBase] = useState(value);
  const dirty = draft !== base;

  useEffect(() => {
    if (!saved) return;
    const id = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(id);
  }, [saved]);

  const save = () => {
    if (!dirty || update.isPending) return;
    const sent = draft;
    update.mutate(
      { system_prompt: sent },
      {
        onSuccess: () => {
          setBase(sent);
          setSaved(true);
        },
      },
    );
  };

  return (
    <div className="grid gap-[3px] text-[12.5px] text-mute">
      <label htmlFor="panel-system">{t("panel.systemPrompt")}</label>
      <Textarea
        id="panel-system"
        className="h-[92px] resize-y"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.ctrlKey) {
            e.preventDefault();
            save();
          }
        }}
        aria-describedby="panel-system-state"
      />
      <div id="panel-system-state" className="flex min-h-7 flex-wrap items-center justify-between gap-2" aria-live="polite">
        {dirty ? (
          <>
            <span className="text-warn wrap-anywhere">{t("panel.unsaved")}</span>
            <Button size="sm" variant="primary" onMouseDown={(e) => e.preventDefault()} onClick={save} disabled={update.isPending}>
              {t("common.save")}
            </Button>
          </>
        ) : saved ? (
          <span className="text-ok">{t("settings.saved")} ✓</span>
        ) : (
          <span className="wrap-anywhere">{t("panel.systemHint")}</span>
        )}
      </div>
      {update.isError && (
        <span role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </span>
      )}
    </div>
  );
}
