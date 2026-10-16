// The prompt library in the message box (Phase 12 item 95): typing "/" at the start opens a list
// filtered by what follows; Up/Down choose, Enter or a click puts the prompt in the box. The
// message box keeps the chosen row (pickerKey below); this only draws the list.
import { useTranslation } from "react-i18next";
import type { SavedPrompt } from "@/api/prompts";
import { cn } from "@/lib/utils";

export const PICKER_ROWS = 8;

/** The query when the draft is a "/" command, else null. */
export function slashQuery(draft: string): string | null {
  return draft.startsWith("/") && !draft.includes("\n") ? draft.slice(1) : null;
}

/** The next active row after a key, or "pick" / "close" / null (not the picker's key). */
export function pickerKey(key: string, active: number, count: number): number | "pick" | "close" | null {
  if (key === "ArrowDown") return Math.min(active + 1, Math.max(count - 1, 0));
  if (key === "ArrowUp") return Math.max(active - 1, 0);
  if (key === "Enter") return count ? "pick" : "close";
  if (key === "Escape") return "close";
  return null;
}

export function PromptPicker({
  items,
  total,
  active,
  onPick,
}: {
  items: SavedPrompt[];
  /** how many prompts are saved (to tell "none yet" from "no match") */
  total: number;
  active: number;
  onPick: (p: SavedPrompt) => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="listbox"
      aria-label={t("prompts.title")}
      className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-64 overflow-auto rounded-md border border-line bg-panel p-1 shadow-lg"
    >
      {items.length === 0 ? (
        <p className="px-2 py-1.5 text-[12.5px] text-mute">{total ? t("prompts.noMatch") : t("prompts.none")}</p>
      ) : (
        items.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="option"
            aria-selected={i === active}
            onMouseDown={(e) => e.preventDefault()} // keep the focus in the message box
            onClick={() => onPick(p)}
            className={cn("block w-full rounded px-2 py-1.5 text-left text-[12.5px] hover:bg-acc-soft", i === active && "bg-acc-soft")}
          >
            <span className="font-semibold">{p.title}</span>
            <span className="block truncate text-mute">{p.text}</span>
          </button>
        ))
      )}
    </div>
  );
}
