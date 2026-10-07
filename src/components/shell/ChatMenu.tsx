import { useTranslation } from "react-i18next";
import { useUpdateChat } from "@/api/chats";
import { exportChat, saveFile } from "@/api/io";
import type { ChatSummary } from "@/api/types";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUi } from "@/stores/ui";

/** The "…" menu on each chat in the list: rename, pin, edit tags, share, export, delete. */
export function ChatMenu({ chat, title }: { chat: ChatSummary; title: string }) {
  const { t } = useTranslation();
  const openDialog = useUi((s) => s.openDialog);
  const update = useUpdateChat(chat.id);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="absolute top-1.5 right-1.5 rounded px-2 text-mute hover:bg-acc-soft data-[state=open]:bg-acc-soft"
        aria-label={t("chatMenu.label", { title })}
      >
        …
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => openDialog("rename", chat.id)}>{t("chatMenu.rename")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => update.mutate({ pinned: !chat.pinned })}>
          {chat.pinned ? t("chatMenu.unpin") : t("chatMenu.pin")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog("tags", chat.id)}>{t("chatMenu.tags")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => openDialog("share", chat.id)}>{t("chatMenu.share")}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void exportChat(chat.id, "json").then(saveFile)}>
          {t("chatMenu.exportJson")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void exportChat(chat.id, "md").then(saveFile)}>
          {t("chatMenu.exportMd")}
        </DropdownMenuItem>
        <DropdownMenuItem danger onSelect={() => openDialog("delete", chat.id)}>
          {t("chatMenu.delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
