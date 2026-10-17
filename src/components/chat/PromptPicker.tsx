// The prompt library in the message box (Phase 12 item 95): typing "/" at the start opens a list
// filtered by what follows; Up/Down choose, Enter or a click puts the prompt in the box. The
// message box keeps the chosen row (pickerKey below); this only draws the list.
import { X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { SavedPrompt } from "@/api/prompts";
import type { Skill } from "@/api/skills";
import { cn } from "@/lib/utils";

export const PICKER_ROWS = 8;

/** A row of the list: a saved prompt, or (Phase 13) a skill picked with "/name". */
export type PickerItem = (SavedPrompt & { skill?: false }) | { id: string; title: string; text: string; skill: true };

/** Skills first (their "/name" matches what is typed), then saved prompts. */
export function pickerItems(skills: Skill[], prompts: SavedPrompt[], query: string): PickerItem[] {
  const q = query.toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  const fits = (text: string) => words.every((w) => text.toLowerCase().includes(w));
  const fromSkills: PickerItem[] = skills
    .filter((s) => s.name.startsWith(q) || fits(`${s.name} ${s.description}`))
    .map((s) => ({ id: `skill:${s.id}`, title: `/${s.name}`, text: s.description, skill: true }));
  return [...fromSkills, ...prompts.filter((p) => fits(`${p.title} ${p.text}`))];
}

/** "/name " with a skill's name: the picker is done, the rest is the message. */
export function skillCommand(draft: string, names: Set<string>): string | null {
  const m = /^\/([a-z0-9][a-z0-9-]*)\s/.exec(draft);
  return m && names.has(m[1]) ? m[1] : null;
}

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
  onClose,
}: {
  items: PickerItem[];
  /** how many prompts are saved (to tell "none yet" from "no match") */
  total: number;
  active: number;
  onPick: (p: PickerItem) => void;
  /** the x in the list's header (Esc and a click outside close it too) */
  onClose?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div
      role="listbox"
      aria-label={t("prompts.title")}
      className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-64 overflow-auto rounded-md border border-line bg-panel p-1 shadow-lg"
    >
      {onClose && (
        <div className="sticky top-0 z-10 flex items-center justify-between bg-panel px-2 py-1 text-xs text-mute">
          <span>{t("prompts.pickerHint")}</span>
          <button
            type="button"
            aria-label={t("common.close")}
            title={t("common.close")}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="rounded p-0.5 hover:bg-acc-soft hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      )}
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
            <span className={cn("font-semibold", p.skill && "font-mono")}>{p.title}</span>
            {p.skill && <span className="ml-1.5 rounded-full border border-line px-1.5 text-[10.5px] text-mute">{t("skills.badge")}</span>}
            <span className="block truncate text-mute">{p.text}</span>
          </button>
        ))
      )}
    </div>
  );
}
