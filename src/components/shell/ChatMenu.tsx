import { DropdownMenu as M } from "radix-ui";
import { useTranslation } from "react-i18next";
import { useUpdateChat } from "@/api/chats";
import { useFolders } from "@/api/folders";
import { exportChat, saveFile } from "@/api/io";
import type { ChatSummary } from "@/api/types";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUi } from "@/stores/ui";

/** The "…" menu on each chat in the list: rename, pin, edit tags, share, export, delete. */
export function ChatMenu({ chat, title }: { chat: ChatSummary; title: string }) {
  const { t } = useTranslation();
  const openDialog = useUi((s) => s.openDialog);
  const update = useUpdateChat(chat.id);
  const folders = useFolders().data ?? [];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        // shown on the row's hover or focus, on the open chat, and always on touch screens
        className="absolute top-1 right-1 rounded px-2 text-mute opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 group-has-[[aria-current]]:opacity-100 hover:bg-panel focus-visible:opacity-100 data-[state=open]:bg-panel data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100"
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
        {(folders.length > 0 || chat.folder_id) && (
          <M.Sub>
            <M.SubTrigger className="cursor-pointer rounded-md px-2.5 py-1.5 text-sm outline-none data-[highlighted]:bg-acc-soft data-[state=open]:bg-acc-soft">
              {t("chatMenu.moveTo")} ›
            </M.SubTrigger>
            <M.Portal>
              <M.SubContent
                sideOffset={4}
                className="z-50 grid max-h-72 min-w-[150px] overflow-auto rounded-lg border border-line bg-panel p-1 text-ink shadow-lg"
              >
                {folders.map((f) => (
                  <DropdownMenuItem
                    key={f.id}
                    disabled={chat.folder_id === f.id}
                    onSelect={() => update.mutate({ folder_id: f.id })}
                  >
                    <span className="truncate">{f.name}</span>
                  </DropdownMenuItem>
                ))}
                {chat.folder_id && (
                  <DropdownMenuItem onSelect={() => update.mutate({ folder_id: null })}>{t("chatMenu.noFolder")}</DropdownMenuItem>
                )}
              </M.SubContent>
            </M.Portal>
          </M.Sub>
        )}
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
