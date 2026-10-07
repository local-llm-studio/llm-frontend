import { useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { exportAll, exportChat, type FilePayload, importChats, saveFile } from "@/api/io";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/** Imports this app's JSON, Markdown or HTML files, or the old logger's JSON; chats already here are skipped. */
export function ImportButton({ onResult }: { onResult: (text: string) => void }) {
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

  return (
    <>
      <Button onClick={() => input.current?.click()} title={t("io.importLabel")}>
        {t("chatList.import")}
      </Button>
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

export function ExportMenu({ chatId, onError }: { chatId: string | null; onError: (text: string) => void }) {
  const { t } = useTranslation();
  const run = (job: () => Promise<FilePayload>) => void job().then(saveFile, (e) => onError(errorMessage(t, e)));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button>{t("chatList.export")}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem disabled={!chatId} onSelect={() => chatId && run(() => exportChat(chatId, "json"))}>
          {t("io.exportThisJson")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!chatId} onSelect={() => chatId && run(() => exportChat(chatId, "md"))}>
          {t("io.exportThisMd")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => run(exportAll)}>{t("io.exportAll")}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
