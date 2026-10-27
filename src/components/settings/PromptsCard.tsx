import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type SavedPrompt, usePromptActions, usePrompts } from "@/api/prompts";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Pager, usePage } from "@/components/ui/Pager";

/** The prompt library, on the Customize page (`bare`: no card title). */
export function PromptsCard({ bare = false }: { bare?: boolean }) {
  const { t } = useTranslation();
  const prompts = usePrompts().data ?? [];
  const page = usePage(prompts);
  const { save, remove } = usePromptActions();
  const [editing, setEditing] = useState<Partial<SavedPrompt> | null>(null);

  return (
    // minmax(0,1fr): a long prompt is cut with "…" instead of widening the card past a phone screen
    <Card className="grid grid-cols-[minmax(0,1fr)] gap-2 text-[12.5px]">
      {!bare && <CardTitle>{t("prompts.title")}</CardTitle>}
      <p className="text-mute wrap-anywhere">{t("prompts.intro")}</p>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-1">
        {page.items.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-md border border-line px-2.5 py-1.5">
            <span className="min-w-0 flex-1">
              <span className="font-semibold">{p.title}</span>
              <span className="block truncate text-mute">{p.text}</span>
            </span>
            <Button size="sm" onClick={() => setEditing(p)}>
              {t("prompts.edit")}
            </Button>
            <Button size="sm" variant="danger" onClick={() => remove.mutate(p.id)}>
              {t("agent.remove")}
            </Button>
          </li>
        ))}
      </ul>
      <Pager {...page.pager} />
      {editing ? (
        <form
          className="grid gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(
              { id: editing.id, title: editing.title ?? "", text: editing.text ?? "" },
              { onSuccess: () => setEditing(null) },
            );
          }}
        >
          <Input
            aria-label={t("prompts.name")}
            placeholder={t("prompts.name")}
            maxLength={80}
            value={editing.title ?? ""}
            onChange={(e) => setEditing({ ...editing, title: e.target.value })}
          />
          <Textarea
            aria-label={t("prompts.text")}
            placeholder={t("prompts.textPlaceholder")}
            rows={4}
            maxLength={8000}
            value={editing.text ?? ""}
            onChange={(e) => setEditing({ ...editing, text: e.target.value })}
          />
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={!editing.title?.trim() || !editing.text?.trim() || save.isPending}>
              {t("common.save")}
            </Button>
            <Button type="button" onClick={() => setEditing(null)}>
              {t("common.cancel")}
            </Button>
          </div>
          {save.isError && <p role="alert" className="text-rec">{errorMessage(t, save.error)}</p>}
        </form>
      ) : (
        <div>
          <Button onClick={() => setEditing({ title: "", text: "" })}>{t("prompts.add")}</Button>
        </div>
      )}
    </Card>
  );
}
