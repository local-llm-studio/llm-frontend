import { BarChart3, ChartLine, BookOpen, Bot, Brain, Boxes, Clapperboard, ClipboardCheck, Columns3, Database, Eye, FlaskConical, FolderKanban, LayoutDashboard, ListChecks, MessageSquare, Mic, Pin, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { type Mode, type Page, useUi } from "@/stores/ui";

type Item = { page: Page; icon: typeof MessageSquare; label: string };

// Each mode shows only its own pages, in groups. Settings is in the header,
// for every mode. Each icon has a short visible label (its accessible name); the tooltip has the
// full page name.
const GROUPS: Record<Mode, Item[][]> = {
  // chatting, then what chats use
  chat: [
    [
      { page: "chat", icon: MessageSquare, label: "chat" },
      { page: "projects", icon: FolderKanban, label: "projects" },
      // show the camera or a screen and ask about it
      { page: "look", icon: Eye, label: "look" },
      // a short video from text or a picture
      { page: "video", icon: Clapperboard, label: "video" },
    ],
    [
      // pinned messages of every chat
      { page: "pinned", icon: Pin, label: "pinned" },
      { page: "memory", icon: Brain, label: "memory" },
      { page: "knowledge", icon: BookOpen, label: "knowledge" },
      { page: "review", icon: ClipboardCheck, label: "review" },
      { page: "models", icon: Boxes, label: "models" },
    ],
    // connectors, the prompt library and scheduled prompts
    [{ page: "customize", icon: SlidersHorizontal, label: "customize" }],
  ],
  // building my own AIs, then testing them
  studio: [
    [{ page: "overview", icon: LayoutDashboard, label: "overview" }],
    [
      { page: "myai", icon: Bot, label: "myai" },
      { page: "data", icon: Database, label: "data" },
      { page: "voices", icon: Mic, label: "voices" },
    ],
    [
      { page: "compare", icon: Columns3, label: "compare" },
      { page: "evals", icon: FlaskConical, label: "evals" },
      { page: "stats", icon: BarChart3, label: "stats" },
      // every training run's numbers side by side
      { page: "board", icon: ChartLine, label: "board" },
    ],
    // long agent tasks in one folder
    [{ page: "tasks", icon: ListChecks, label: "tasks" }],
  ],
};

/** The page icons. `onNavigate` runs after a page is chosen (the phone menu closes itself). */
export function Rail({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation();
  const { page, mode, setPage } = useUi();

  return (
    <nav aria-label={t("nav.main")} className="flex min-h-0 flex-col items-center gap-1 overflow-y-auto bg-rail py-2">
      {GROUPS[mode].map((group, g) => (
        <div key={g} className={cn("flex flex-col items-center gap-1", g > 0 && "mt-1 border-t border-white/10 pt-2")}>
          {group.map(({ page: p, icon: Icon, label }) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setPage(p);
                onNavigate?.();
              }}
              aria-current={page === p ? "page" : undefined}
              title={t(`nav.${label}`)}
              className={cn(
                "flex w-[68px] flex-col items-center gap-0.5 rounded-lg px-1 py-1.5 text-rail-ink",
                page === p && "bg-acc text-acc-ink",
              )}
            >
              <Icon className="size-5" strokeWidth={1.7} aria-hidden />
              <span className="line-clamp-2 text-center text-[11px] leading-tight wrap-anywhere">{t(`nav.short.${label}`)}</span>
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
