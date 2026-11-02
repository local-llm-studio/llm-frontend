import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useDeleteChat, useSetTags, useTags, useUpdateChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import type { ChatSummary } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useUi } from "@/stores/ui";
import { ShareDialog } from "./ShareDialog";

/** Renders whichever chat dialog the chat menu opened (rename, tags, delete, share). */
export function ChatDialogs() {
  const dialog = useUi((s) => s.dialog);
  const close = useUi((s) => s.closeDialog);
  const chat = useChats().data?.find((c) => c.id === dialog?.chatId);
  if (!dialog || !chat) return null;
  const onOpenChange = (open: boolean) => !open && close();
  return (
    <Dialog open onOpenChange={onOpenChange}>
      {dialog.kind === "rename" && <RenameDialog chat={chat} onDone={close} />}
      {dialog.kind === "tags" && <TagsDialog chat={chat} onDone={close} />}
      {dialog.kind === "delete" && <DeleteDialog chat={chat} onDone={close} />}
      {dialog.kind === "share" && <ShareDialog chatId={chat.id} />}
    </Dialog>
  );
}

function ErrorLine({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return (
    <p role="alert" className="mt-2 text-[12.5px] text-rec wrap-anywhere">
      {errorMessage(t, error)}
    </p>
  );
}

function RenameDialog({ chat, onDone }: { chat: ChatSummary; onDone: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const [title, setTitle] = useState(chat.title);
  const save = () => {
    const clean = title.trim();
    if (clean) update.mutate({ title: clean }, { onSuccess: onDone });
  };
  return (
    <DialogContent
      title={t("dialogs.renameTitle")}
      footer={
        <>
          <DialogClose asChild>
            <Button>{t("common.cancel")}</Button>
          </DialogClose>
          <Button variant="primary" onClick={save} disabled={!title.trim() || update.isPending}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <form
        className="px-[18px] py-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label className="grid gap-1 text-[12.5px] text-mute">
          {t("dialogs.renameLabel")}
          <Input autoFocus maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        {update.isError && <ErrorLine error={update.error} />}
      </form>
    </DialogContent>
  );
}

function TagsDialog({ chat, onDone }: { chat: ChatSummary; onDone: () => void }) {
  const { t } = useTranslation();
  const setTags = useSetTags(chat.id);
  const allTags = useTags().data ?? [];
  const [tags, setLocal] = useState<string[]>(chat.tags);
  const [draft, setDraft] = useState("");
  const add = (name: string) => {
    const clean = name.trim().toLowerCase();
    if (clean && !tags.includes(clean)) setLocal([...tags, clean]);
    setDraft("");
  };
  const suggestions = allTags.filter((n) => !tags.includes(n));

  return (
    <DialogContent
      title={t("dialogs.tagsTitle")}
      description={t("dialogs.tagsHint")}
      footer={
        <>
          <DialogClose asChild>
            <Button>{t("common.cancel")}</Button>
          </DialogClose>
          <Button variant="primary" onClick={() => setTags.mutate(tags, { onSuccess: onDone })}>
            {t("common.save")}
          </Button>
        </>
      }
    >
      <div className="grid gap-3 px-[18px] py-4">
        <ul className="flex flex-wrap gap-1.5" aria-label={t("dialogs.tagsCurrent")}>
          {tags.length === 0 && <li className="text-[12.5px] text-mute">{t("dialogs.tagsNone")}</li>}
          {tags.map((n) => (
            <li key={n} className="flex items-center gap-1 rounded-full border border-line py-px pr-1 pl-2.5 text-xs">
              <span className="wrap-anywhere">{n}</span>
              <button
                type="button"
                className="rounded-full px-1 text-mute hover:text-rec"
                aria-label={t("dialogs.tagRemove", { tag: n })}
                onClick={() => setLocal(tags.filter((x) => x !== n))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
        <Input
          autoFocus
          maxLength={40}
          list="tag-suggestions"
          value={draft}
          placeholder={t("dialogs.tagsPlaceholder")}
          aria-label={t("dialogs.tagsPlaceholder")}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if ((e.key === "Enter" || e.key === ",") && !e.nativeEvent.isComposing) {
              e.preventDefault();
              add(draft);
            }
          }}
        />
        <datalist id="tag-suggestions">
          {suggestions.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        {setTags.isError && <ErrorLine error={setTags.error} />}
      </div>
    </DialogContent>
  );
}

function DeleteDialog({ chat, onDone }: { chat: ChatSummary; onDone: () => void }) {
  const { t } = useTranslation();
  const del = useDeleteChat();
  const { selectedChatId, selectChat } = useUi();
  const remove = () =>
    del.mutate(chat.id, {
      onSuccess: () => {
        if (selectedChatId === chat.id) selectChat(null);
        if (useUi.getState().projectChatId === chat.id) useUi.setState({ projectChatId: null });
        onDone();
      },
    });
  return (
    <DialogContent
      role="alertdialog"
      title={t("dialogs.deleteTitle")}
      // Focus starts on Cancel so Enter never deletes by accident.
      onOpenAutoFocus={(e) => {
        e.preventDefault();
        document.getElementById("delete-cancel")?.focus();
      }}
      footer={
        <>
          <DialogClose asChild>
            <Button id="delete-cancel">{t("common.cancel")}</Button>
          </DialogClose>
          <Button className="border-rec bg-rec text-white" onClick={remove} disabled={del.isPending}>
            {t("dialogs.deleteConfirm")}
          </Button>
        </>
      }
    >
      <div className="px-[18px] py-4 wrap-anywhere">
        {t("dialogs.deleteBody", { title: chat.title || t("chat.untitled") })}
        {del.isError && <ErrorLine error={del.error} />}
      </div>
    </DialogContent>
  );
}
