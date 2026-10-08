import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, errorMessage } from "@/api/client";
import { useDismissProposal, useSaveMemory } from "@/api/memories";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** "Remember this?" under an answer: the model only suggests; nothing is saved without Accept. */
export function MemoryProposals({ messageId, chatId, proposals }: { messageId: string; chatId: string; proposals: string[] }) {
  if (!proposals.length) return null;
  return (
    <div className="mt-2 grid gap-1.5">
      {proposals.map((p) => (
        <Proposal key={p} messageId={messageId} chatId={chatId} proposal={p} />
      ))}
    </div>
  );
}

function Proposal({ messageId, chatId, proposal }: { messageId: string; chatId: string; proposal: string }) {
  const { t } = useTranslation();
  const save = useSaveMemory();
  const dismiss = useDismissProposal();
  const [text, setText] = useState(proposal);
  const [editing, setEditing] = useState(false);
  const secret = save.error instanceof ApiError && save.error.code === "MEMORY_LOOKS_SECRET";
  const accept = (confirm = false) =>
    save.mutate({ draft: { text, confirm, from_message_id: messageId, proposal }, chatId });

  return (
    <div className="rounded-md border border-dashed border-acc px-2.5 py-2 text-[12.5px]" role="group" aria-label={t("memory.proposalLabel")}>
      <div className="mb-1 font-semibold">{t("memory.rememberThis")}</div>
      {editing ? (
        <Input aria-label={t("memory.fact")} value={text} onChange={(e) => setText(e.target.value)} />
      ) : (
        <p className="wrap-anywhere">{text}</p>
      )}
      {secret && <SecretWarning reasons={(save.error as ApiError).params.reasons} />}
      {save.isError && !secret && <p className="mt-1 text-rec">{errorMessage(t, save.error)}</p>}
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {secret ? (
          <Button size="sm" variant="danger" onClick={() => accept(true)} disabled={save.isPending}>
            {t("memory.saveAnyway")}
          </Button>
        ) : (
          <Button size="sm" variant="primary" onClick={() => accept()} disabled={save.isPending || !text.trim()}>
            {t("memory.accept")}
          </Button>
        )}
        {!editing && (
          <Button size="sm" onClick={() => setEditing(true)}>
            {t("memory.edit")}
          </Button>
        )}
        <Button size="sm" onClick={() => dismiss.mutate({ messageId, proposal, chatId })} disabled={dismiss.isPending}>
          {t("memory.reject")}
        </Button>
      </div>
    </div>
  );
}

export function SecretWarning({ reasons }: { reasons: unknown }) {
  const { t } = useTranslation();
  const list = Array.isArray(reasons) ? reasons.map((r) => t(`memory.secretReasons.${r}`, { defaultValue: String(r) })) : [];
  return (
    <p role="alert" className="mt-1 text-warn wrap-anywhere">
      {t("memory.secretWarning", { reasons: list.join(", ") })}
    </p>
  );
}
