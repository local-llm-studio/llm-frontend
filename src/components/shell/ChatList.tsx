import { FolderKanban, FolderPlus, Ghost, Search, SquarePen } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useCreateChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import { useCreateFolder, useFolders } from "@/api/folders";
import type { ChatSummary } from "@/api/types";
import { IconButton } from "@/components/chat/IconButton";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/lib/useDebounced";
import { FolderSection } from "./ChatFolders";
import { ChatMenu } from "./ChatMenu";
import { ChatListMenu } from "./ImportExport";
import { SearchResults } from "./SearchResults";
import { type DateGroup, dateGroup, formatListDate } from "@/lib/format";
import { CHAT_SHORTCUTS } from "@/lib/chatShortcuts";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

const GROUPS: DateGroup[] = ["today", "thisWeek", "older"];

export function ChatList() {
  const { t, i18n } = useTranslation();
  const chats = useChats();
  const create = useCreateChat();
  const { selectedChatId, selectChat, page, setPage } = useUi();

  // Open the most recent chat on first load.
  useEffect(() => {
    if (page === "chat" && !selectedChatId && chats.data?.length) selectChat(chats.data[0].id);
  }, [page, chats.data, selectedChatId, selectChat]);

  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const debounced = useDebounced(query, 250);
  const searching = query.trim().length > 0;

  const newChat = () => create.mutate(undefined, { onSuccess: (c) => selectChat(c.id) });
  const newTemporary = () => create.mutate({ temporary: true }, { onSuccess: (c) => selectChat(c.id) });
  const folders = useFolders();
  const createFolder = useCreateFolder();
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null);
  // a new folder starts with a default name, ready to be typed over
  const newFolder = () => createFolder.mutate(t("folders.newName"), { onSuccess: (f) => setRenamingFolder(f.id) });

  const list = chats.data ?? [];
  const folderIds = new Set((folders.data ?? []).map((f) => f.id));
  // a chat in a folder shows only there (a folder that no longer exists does not hide it)
  const loose = list.filter((c) => !c.folder_id || !folderIds.has(c.folder_id));
  const pinned = loose.filter((c) => c.pinned);
  const grouped = GROUPS.map((g) => ({
    group: g,
    items: loose.filter((c) => !c.pinned && dateGroup(c.updated_at) === g),
  }));

  const row = (c: ChatSummary) => {
    const title = c.title || t("chat.untitled");
    const selected = page === "chat" && c.id === selectedChatId;
    return (
      <li
        key={c.id}
        className={cn("group relative mx-2 rounded-md hover:bg-acc-soft/60", selected && "bg-acc-soft hover:bg-acc-soft")}
      >
        <button
          type="button"
          onClick={() => selectChat(c.id)}
          aria-current={selected ? "true" : undefined}
          // the last change is in the tooltip; the row keeps to one line, like LM Studio
          title={formatListDate(c.updated_at, i18n.language)}
          className="block w-full rounded-md py-1.5 pr-9 pl-2.5 text-left"
        >
          <span className={cn("block truncate", selected && "font-semibold")}>{title}</span>
          {c.tags.length > 0 && (
            <span className="mt-0.5 flex flex-wrap gap-1">
              {c.tags.map((tag) => (
                <span key={tag} className="rounded-full border border-line px-2 text-xs text-mute">
                  {tag}
                </span>
              ))}
            </span>
          )}
        </button>
        <ChatMenu chat={c} title={title} />
      </li>
    );
  };

  const section = (key: string, title: string, items: ChatSummary[]) =>
    items.length > 0 && (
      <section key={key} aria-label={title}>
        <h3 className="px-4 pt-3 pb-1 text-xs font-semibold text-mute">{title}</h3>
        <ul>{items.map(row)}</ul>
      </section>
    );

  return (
    <aside aria-label={t("chatList.label")} className="flex min-h-0 min-w-0 flex-col border-r border-line bg-panel">
      <div className="grid gap-2 px-3 pt-2.5 pb-1">
        <div className="flex items-center gap-0.5">
          <h2 className="flex-1 truncate font-semibold">{t("chatList.label")}</h2>
          <ChatListMenu chatId={selectedChatId} onResult={setNotice} />
          <IconButton
            label={t("chatList.newChat")}
            shortcut={CHAT_SHORTCUTS.newChat.label}
            onClick={newChat}
            disabled={create.isPending}
          >
            <SquarePen aria-hidden />
          </IconButton>
          <IconButton label={t("chatList.temporary")} onClick={newTemporary} disabled={create.isPending}>
            <Ghost aria-hidden />
          </IconButton>
        </div>
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-mute" />
          <Input
            type="search"
            className="w-full pl-8"
            placeholder={t("chatList.search")}
            aria-label={t("chatList.search")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          />
        </div>
        <button
          type="button"
          onClick={() => setPage("projects")}
          aria-current={page === "projects" ? "page" : undefined}
          className={cn(
            "flex items-center gap-2 rounded-md px-1.5 py-1 text-left font-medium hover:bg-acc-soft/60",
            page === "projects" && "bg-acc-soft",
          )}
        >
          <FolderKanban aria-hidden className="size-4 text-mute" />
          {t("projects.title")}
        </button>
        <button
          type="button"
          onClick={newFolder}
          disabled={createFolder.isPending}
          className="flex items-center gap-2 rounded-md px-1.5 py-1 text-left font-medium hover:bg-acc-soft/60 disabled:opacity-45"
        >
          <FolderPlus aria-hidden className="size-4 text-mute" />
          {t("folders.new")}
        </button>
        {notice && (
          <p role="status" className="text-[12.5px] wrap-anywhere">
            {notice}
          </p>
        )}
        {create.isError && (
          <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {errorMessage(t, create.error)}
          </p>
        )}
      </div>
      <div className="min-h-0 overflow-auto pb-2">
        {searching ? (
          <SearchResults query={debounced} onOpen={() => setQuery("")} />
        ) : (
          <>
        {chats.isError && <p className="px-3.5 text-rec wrap-anywhere">{errorMessage(t, chats.error)}</p>}
        {chats.isSuccess && list.length === 0 && (
          <p className="px-3.5 py-2 text-mute wrap-anywhere">{t("chatList.empty")}</p>
        )}
        {(folders.data ?? []).map((f) => (
          <FolderSection
            key={f.id}
            folder={f}
            chats={list.filter((c) => c.folder_id === f.id)}
            row={row}
            renaming={renamingFolder === f.id}
            onRenamed={() => setRenamingFolder(null)}
          />
        ))}
        {section("pinned", t("chatList.groups.pinned"), pinned)}
        {grouped.map((g) => section(g.group, t(`chatList.groups.${g.group}`), g.items))}
          </>
        )}
      </div>
    </aside>
  );
}
