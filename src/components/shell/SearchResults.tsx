import { useTranslation } from "react-i18next";
import { FileText } from "lucide-react";
import { useActivateMessage, useSearch, useSearchNotes } from "@/api/chats";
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
  const notes = useSearchNotes(query).data ?? [];
  const activate = useActivateMessage();
  const selectChat = useUi((s) => s.selectChat);

  const open = (r: SearchResult) => {
    const done = () => {
      // a project's chat opens in its project
      if (r.project_id) useUi.getState().openProjectChat(r.project_id, r.chat_id, r.message_id);
      else selectChat(r.chat_id, r.message_id);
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
      {notes.length > 0 && (
        <>
          <h3 className="px-3.5 pt-3 pb-0.5 text-xs font-semibold text-mute">{t("search.notes", { count: notes.length })}</h3>
          <ul aria-label={t("search.notes", { count: notes.length })}>
            {notes.map((n) => (
              <li key={n.note_id}>
                <button
                  type="button"
                  onClick={() => {
                    useUi.getState().openProjectNote(n.project_id, n.note_id);
                    onOpen();
                  }}
                  className="block w-full px-3.5 py-2 text-left hover:bg-acc-soft"
                >
                  <b className="flex items-center gap-1.5 truncate font-medium">
                    <FileText aria-hidden className="size-3.5 shrink-0 text-mute" />
                    {n.title || t("projectNotes.untitled")}
                  </b>
                  <small className="block text-mute">{formatListDate(n.updated_at, i18n.language)}</small>
                  <span className="line-clamp-3 text-[12.5px] wrap-anywhere">
                    <Highlighted text={n.snippet} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
