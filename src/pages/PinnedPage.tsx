import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api, errorMessage } from "@/api/client";
import { usePinMessage } from "@/api/review";
import type { Message } from "@/api/types";
import { Markdown } from "@/components/chat/Markdown";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Pager, usePage } from "@/components/ui/Pager";
import { formatDateTime } from "@/lib/format";
import { useUi } from "@/stores/ui";

interface Pinned {
  message: Message;
  chat_id: string;
  chat_title: string | null;
}

/** Why it was pinned: saved when the box is left or Enter is pressed. */
function PinNote({ note, onSave }: { note: string; onSave: (note: string) => void }) {
  const { t } = useTranslation();
  const [text, setText] = useState(note);
  const save = () => text.trim() !== note && onSave(text.trim());
  return (
    <Input
      className="h-8"
      aria-label={t("pinned.note")}
      placeholder={t("pinned.notePlaceholder")}
      maxLength={500}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), save())}
    />
  );
}

/** Pinned messages of every chat, newest first: a notebook of what was worth keeping. */
export function PinnedPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const pinned = useQuery({ queryKey: ["pinned"], queryFn: () => api<Pinned[]>("/api/pinned") });
  const pin = usePinMessage();
  const selectChat = useUi((s) => s.selectChat);
  const [query, setQuery] = useState("");
  const q = query.trim().toLocaleLowerCase();
  const shown = (pinned.data ?? []).filter(
    (p) =>
      !q ||
      [p.message.content, p.chat_title ?? "", p.message.pin_note ?? ""].some((text) => text.toLocaleLowerCase().includes(q)),
  );
  const page = usePage(shown, q);
  // a pinned message may be on a branch the chat does not show: show that branch, then go to it
  const open = (p: Pinned) =>
    api(`/api/messages/${p.message.id}/activate`, { method: "POST" }).finally(() => {
      void qc.invalidateQueries({ queryKey: ["chat", p.chat_id] });
      selectChat(p.chat_id, p.message.id);
    });

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("pinned.title")}</h2>
        <Input type="search" className="h-8 max-w-64" aria-label={t("pinned.search")} placeholder={t("pinned.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[900px] grid-cols-[minmax(0,1fr)] gap-3">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("pinned.intro")}</p>
          {pinned.isError && <p className="text-rec wrap-anywhere">{errorMessage(t, pinned.error)}</p>}
          {pinned.data && shown.length === 0 && <p className="text-mute">{t(q ? "pinned.noMatch" : "pinned.empty")}</p>}
          {page.items.map((p) => (
            <Card key={p.message.id} className="grid gap-2 text-[13px]" aria-label={p.chat_title || t("chat.untitled")}>
              <div className="flex flex-wrap items-center gap-2 text-xs text-mute">
                <span className="font-semibold text-ink wrap-anywhere">{p.chat_title || t("chat.untitled")}</span>
                <span>{t(p.message.role === "user" ? "pinned.question" : "pinned.answer")}</span>
                {p.message.model && <span className="font-mono wrap-anywhere">{p.message.model}</span>}
                <time dateTime={p.message.created_at}>{formatDateTime(p.message.created_at, i18n.language)}</time>
                <span className="flex-1" />
                <Button size="sm" onClick={() => void open(p)}>
                  {t("pinned.open")}
                </Button>
                <Button size="sm" disabled={pin.isPending} onClick={() => pin.mutate({ id: p.message.id, pinned: false })}>
                  {t("pin.unpin")}
                </Button>
              </div>
              <PinNote
                key={p.message.pin_note ?? ""}
                note={p.message.pin_note ?? ""}
                onSave={(note) => pin.mutate({ id: p.message.id, pinned: true, note })}
              />
              <div className="max-h-64 overflow-auto">
                <Markdown text={p.message.content} />
              </div>
            </Card>
          ))}
          <Pager {...page.pager} />
        </div>
      </div>
    </section>
  );
}
