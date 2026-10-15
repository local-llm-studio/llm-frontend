import { useQueryClient } from "@tanstack/react-query";
import { Ellipsis } from "lucide-react";
import { DropdownMenu as M } from "radix-ui";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { exportAll, exportChat, type FilePayload, importChats, saveFile } from "@/api/io";
import { IconButton } from "@/components/chat/IconButton";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** The ⋯ menu at the top of the chat list: import (this app's JSON, Markdown or HTML files, or the
 * old logger's JSON; chats already here are skipped) and export. */
export function ChatListMenu({ chatId, onResult }: { chatId: string | null; onResult: (text: string) => void }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const r = await importChats(await file.text(), file.name);
      onResult(t("io.imported", { count: r.imported, skipped: r.skipped }));
      void qc.invalidateQueries({ queryKey: ["chats"] });
      void qc.invalidateQueries({ queryKey: ["tags"] });
    } catch (e) {
      onResult(errorMessage(t, e));
    } finally {
      if (input.current) input.current.value = "";
    }
  };
  const run = (job: () => Promise<FilePayload>) => void job().then(saveFile, (e) => onResult(errorMessage(t, e)));

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label={t("chatList.more")}>
            <Ellipsis aria-hidden />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem title={t("io.importLabel")} onSelect={() => input.current?.click()}>
            {t("chatList.import")}
          </DropdownMenuItem>
          <M.Separator className="my-1 h-px bg-line" />
          <M.Label className="px-2.5 py-1 text-xs font-semibold text-mute">{t("chatList.export")}</M.Label>
          <DropdownMenuItem disabled={!chatId} onSelect={() => chatId && run(() => exportChat(chatId, "json"))}>
            {t("io.exportThisJson")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={!chatId} onSelect={() => chatId && run(() => exportChat(chatId, "md"))}>
            {t("io.exportThisMd")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => run(exportAll)}>{t("io.exportAll")}</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={input}
        type="file"
        accept=".json,.md,.markdown,.html,.htm,application/json,text/markdown,text/html"
        hidden
        aria-label={t("io.importLabel")}
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
    </>
  );
}
