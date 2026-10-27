// Long lists are shown 10 at a time, with Previous / Next under them. usePage cuts a list the
// page already has; a list the backend pages (the data viewer) gives Pager its own offset.
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

export const PAGE_SIZE = 10;

/** One page of `items`; back to the first page when `resetKey` changes (a new search or filter). */
export function usePage<T>(items: readonly T[] | undefined, resetKey: unknown = null, size = PAGE_SIZE) {
  // the offset belongs to the key it was chosen under: another key starts again at 0
  const [state, setState] = useState({ offset: 0, key: resetKey });
  const offset = Object.is(state.key, resetKey) ? state.offset : 0;
  const setOffset = (o: number) => setState({ offset: o, key: resetKey });
  const list = items ?? [];
  // a shorter list (an item deleted on the last page) stays on a page that exists
  const start = offset < list.length ? offset : Math.max(0, Math.floor((list.length - 1) / size) * size);
  return {
    items: list.slice(start, start + size),
    pager: { offset: start, total: list.length, size, onOffset: setOffset },
  };
}

export function Pager({ offset, total, size = PAGE_SIZE, onOffset }: { offset: number; total: number; size?: number; onOffset: (offset: number) => void }) {
  const { t, i18n } = useTranslation();
  if (total <= size) return null;
  const n = (v: number) => v.toLocaleString(i18n.language);
  return (
    <nav className="flex flex-wrap items-center justify-end gap-2 text-[12px]" aria-label={t("pager.label")}>
      <span className="text-mute">{t("pager.range", { from: n(offset + 1), to: n(Math.min(offset + size, total)), count: n(total) })}</span>
      <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => onOffset(Math.max(0, offset - size))}>
        {t("pager.prev")}
      </Button>
      <Button size="sm" variant="ghost" disabled={offset + size >= total} onClick={() => onOffset(offset + size)}>
        {t("pager.next")}
      </Button>
    </nav>
  );
}
