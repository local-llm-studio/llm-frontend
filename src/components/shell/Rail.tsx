import { BarChart3, FlaskConical, BookMarked, BookOpen, Brain, Boxes, ClipboardCheck, Columns3, MessageSquare, ScrollText, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type Page, useUi } from "@/stores/ui";
import { cn } from "@/lib/utils";

// Only pages that exist in this phase are shown.
const ITEMS: { page: Page; icon: typeof MessageSquare; label: string }[] = [
  { page: "chat", icon: MessageSquare, label: "nav.chat" },
  { page: "compare", icon: Columns3, label: "nav.compare" },
  { page: "templates", icon: BookMarked, label: "nav.templates" },
  { page: "models", icon: Boxes, label: "nav.models" },
  { page: "evals", icon: FlaskConical, label: "nav.evals" },
  { page: "knowledge", icon: BookOpen, label: "nav.knowledge" },
  { page: "memory", icon: Brain, label: "nav.memory" },
  { page: "review", icon: ClipboardCheck, label: "nav.review" },
  { page: "activity", icon: ScrollText, label: "nav.activity" },
  { page: "stats", icon: BarChart3, label: "nav.stats" },
];

export function Rail() {
  const { t } = useTranslation();
  const { page, setPage } = useUi();

  const item = (p: Page, Icon: typeof MessageSquare, label: string) => (
    <button
      key={p}
      type="button"
      onClick={() => setPage(p)}
      aria-current={page === p ? "page" : undefined}
      aria-label={t(label)}
      title={t(label)}
      className={cn(
        "grid size-11 place-items-center rounded-lg text-rail-ink",
        page === p && "bg-acc text-acc-ink",
      )}
    >
      <Icon className="size-[22px]" strokeWidth={1.7} aria-hidden />
    </button>
  );

  return (
    <nav aria-label={t("nav.main")} className="flex flex-col items-center gap-1 bg-rail py-2.5">
      {ITEMS.map((i) => item(i.page, i.icon, i.label))}
      <span className="flex-1" />
      {item("settings", Settings, "nav.settings")}
    </nav>
  );
}
