import { useTranslation } from "react-i18next";
import { useActivateMessage, useSearch } from "@/api/chats";
import { errorMessage } from "@/api/client";
import type { SearchResult } from "@/api/types";
import { formatListDate } from "@/lib/format";
import { useUi } from "@/stores/ui";

const MARK_START = "\u0002";
const MARK_END = "\u0003";

/** Splits a snippet on the backend's start/end markers into plain and matched parts. */
export function splitMarks(text: string): { text: string; match: boolean }[] {
  const out: { text: string; match: boolean }[] = [];
  let rest = text;
  for (;;) {
    const start = rest.indexOf(MARK_START);
    const end = start >= 0 ? rest.indexOf(MARK_END, start) : -1;
    if (start < 0 || end < 0) break;
    if (start > 0) out.push({ text: rest.slice(0, start), match: false });
    out.push({ text: rest.slice(start + 1, end), match: true });
    rest = rest.slice(end + 1);
  }
  if (rest) out.push({ text: rest, match: false });
  return out;
}

/** Matches become <mark>; everything is rendered as text, never as HTML. */
export function Highlighted({ text }: { text: string }) {
  return (
    <>
      {splitMarks(text).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded bg-acc-soft px-0.5 text-ink">
            {p.text}
          </mark>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

export function SearchResults({ query, onOpen }: { query: string; onOpen: () => void }) {
  const { t, i18n } = useTranslation();
  const search = useSearch(query);
  const activate = useActivateMessage();
  const selectChat = useUi((s) => s.selectChat);

  const open = (r: SearchResult) => {
    const done = () => {
      selectChat(r.chat_id, r.message_id);
      onOpen();
    };
    // A match may sit on another version of the chat: switch to it first.
    if (r.message_id) activate.mutate(r.message_id, { onSuccess: done });
    else done();
  };

  const results = search.data ?? [];
  return (
    <section aria-label={t("search.results")}>
      <h3 className="px-3.5 pt-2 pb-0.5 text-xs font-semibold text-mute" role="status">
        {search.isFetching && !search.data ? t("common.loading") : t("search.count", { count: results.length })}
      </h3>
      {search.isError && <p className="px-3.5 text-rec wrap-anywhere">{errorMessage(t, search.error)}</p>}
      <ul>
        {results.map((r) => (
          <li key={`${r.chat_id}-${r.message_id ?? "title"}`}>
            <button type="button" onClick={() => open(r)} className="block w-full px-3.5 py-2 text-left hover:bg-acc-soft">
              <b className="block truncate font-medium">{r.title || t("chat.untitled")}</b>
              <small className="block text-mute">
                {r.role ? t(`search.role.${r.role}`) : t("search.inTitle")} · {formatListDate(r.updated_at, i18n.language)}
              </small>
              {r.snippet && (
                <span className="line-clamp-3 text-[12.5px] wrap-anywhere">
                  <Highlighted text={r.snippet} />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
