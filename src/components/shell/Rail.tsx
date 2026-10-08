import { BarChart3, BookMarked, BookOpen, Brain, Boxes, ClipboardCheck, Columns3, FlaskConical, MessageSquare } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { type Mode, type Page, useUi } from "@/stores/ui";

type Item = { page: Page; icon: typeof MessageSquare; label: string };

// Each mode shows only its own pages, in groups (INFORMATION_ARCHITECTURE.md). Settings is in
// the header, for every mode.
const GROUPS: Record<Mode, Item[][]> = {
  chat: [
    [{ page: "chat", icon: MessageSquare, label: "nav.chat" }],
    [
      { page: "templates", icon: BookMarked, label: "nav.templates" },
      { page: "memory", icon: Brain, label: "nav.memory" },
      { page: "knowledge", icon: BookOpen, label: "nav.knowledge" },
      { page: "review", icon: ClipboardCheck, label: "nav.review" },
    ],
    [{ page: "models", icon: Boxes, label: "nav.models" }],
  ],
  lab: [
    [
      { page: "compare", icon: Columns3, label: "nav.compare" },
      { page: "evals", icon: FlaskConical, label: "nav.evals" },
      { page: "stats", icon: BarChart3, label: "nav.stats" },
    ],
  ],
};

export function Rail() {
  const { t } = useTranslation();
  const { page, mode, setPage } = useUi();

  return (
    <nav aria-label={t("nav.main")} className="flex flex-col items-center gap-1 bg-rail py-2.5">
      {GROUPS[mode].map((group, g) => (
        <div key={g} className={cn("flex flex-col items-center gap-1", g > 0 && "mt-1.5 border-t border-white/10 pt-2.5")}>
          {group.map(({ page: p, icon: Icon, label }) => (
            <button
              key={p}
              type="button"
              onClick={() => setPage(p)}
              aria-current={page === p ? "page" : undefined}
              aria-label={t(label)}
              title={t(label)}
              className={cn("grid size-11 place-items-center rounded-lg text-rail-ink", page === p && "bg-acc text-acc-ink")}
            >
              <Icon className="size-[22px]" strokeWidth={1.7} aria-hidden />
            </button>
          ))}
        </div>
      ))}
    </nav>
  );
}
