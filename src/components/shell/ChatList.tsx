import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useChats, useCreateChat } from "@/api/chats";
import { errorMessage } from "@/api/client";
import type { ChatSummary } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useDebounced } from "@/lib/useDebounced";
import { ChatMenu } from "./ChatMenu";
import { TemplateMenu } from "./TemplateMenu";
import { ExportMenu, ImportButton } from "./ImportExport";
import { SearchResults } from "./SearchResults";
import { type DateGroup, dateGroup, formatListDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";

const GROUPS: DateGroup[] = ["today", "thisWeek", "older"];

export function ChatList() {
  const { t, i18n } = useTranslation();
  const chats = useChats();
  const create = useCreateChat();
  const { selectedChatId, selectChat } = useUi();

  // Open the most recent chat on first load.
  useEffect(() => {
    if (!selectedChatId && chats.data?.length) selectChat(chats.data[0].id);
  }, [chats.data, selectedChatId, selectChat]);

  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const debounced = useDebounced(query, 250);
  const searching = query.trim().length > 0;

  const newChat = () => create.mutate(undefined, { onSuccess: (c) => selectChat(c.id) });

  const list = chats.data ?? [];
  const pinned = list.filter((c) => c.pinned);
  const grouped = GROUPS.map((g) => ({
    group: g,
    items: list.filter((c) => !c.pinned && dateGroup(c.updated_at) === g),
  }));

  const row = (c: ChatSummary) => {
    const title = c.title || t("chat.untitled");
    return (
      <li key={c.id} className={cn("relative border-l-[3px] border-transparent", c.id === selectedChatId && "border-acc bg-acc-soft")}>
        <button
          type="button"
          onClick={() => selectChat(c.id)}
          aria-current={c.id === selectedChatId ? "true" : undefined}
          className="block w-full py-2 pr-9 pl-3.5 text-left"
        >
          <b className="block truncate font-medium">{title}</b>
          <small className="text-mute">{formatListDate(c.updated_at, i18n.language)}</small>
          {c.tags.map((tag) => (
            <span key={tag} className="ml-1 inline-block rounded-full border border-line px-2 text-xs text-mute">
              {tag}
            </span>
          ))}
        </button>
        <ChatMenu chat={c} title={title} />
      </li>
    );
  };

  const section = (key: string, title: string, items: ChatSummary[]) =>
    items.length > 0 && (
      <section key={key} aria-label={title}>
        <h3 className="px-3.5 pt-2 pb-0.5 text-xs font-semibold text-mute">{title}</h3>
        <ul>{items.map(row)}</ul>
      </section>
    );

  return (
    <aside aria-label={t("chatList.label")} className="flex min-h-0 flex-col border-r border-line bg-panel">
      <div className="grid gap-2 p-3">
        <div className="flex flex-wrap gap-1.5">
          <Button variant="primary" className="flex-1" onClick={newChat} disabled={create.isPending}>
            {t("chatList.newChat")}
          </Button>
          <TemplateMenu />
          <ImportButton onResult={setNotice} />
          <ExportMenu chatId={selectedChatId} onError={setNotice} />
        </div>
        <Input
          type="search"
          placeholder={t("chatList.search")}
          aria-label={t("chatList.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        />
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
        {section("pinned", t("chatList.groups.pinned"), pinned)}
        {grouped.map((g) => section(g.group, t(`chatList.groups.${g.group}`), g.items))}
          </>
        )}
      </div>
    </aside>
  );
}
