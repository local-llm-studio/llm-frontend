// Customize (like Claude's): skills, connectors, plugins, the prompt library and scheduled prompts.
// Connectors are shown as cards; only the ones built so far can be connected, the others say
// "Coming soon" (Phase 12, user's choice 2026-10-17).
import { Calendar, Check, FolderOpen, GitBranch, Kanban, Mail, MessagesSquare, NotebookText, Plus, Search, Table2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAgent } from "@/api/agent";
import { PluginsTab } from "@/components/customize/PluginsTab";
import { SkillsTab } from "@/components/customize/SkillsTab";
import { ConnectorsCard } from "@/components/settings/ConnectorsCard";
import { PromptsCard } from "@/components/settings/PromptsCard";
import { SchedulesCard } from "@/components/settings/SchedulesCard";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

// Phase 13: Skills and Plugins first, in the same order as Claude's Customize
type Tab = "skills" | "connectors" | "plugins" | "prompts" | "schedules";
const TABS: Tab[] = ["skills", "connectors", "plugins", "prompts", "schedules"];

/** Connectors: `ready` ones can be set up here; the rest are listed as coming. */
export const CONNECTORS = [
  { id: "notion", name: "Notion", icon: NotebookText, ready: true },
  { id: "github", name: "GitHub", icon: GitBranch, ready: false },
  { id: "drive", name: "Google Drive", icon: FolderOpen, ready: false },
  { id: "gmail", name: "Gmail", icon: Mail, ready: false },
  { id: "calendar", name: "Google Calendar", icon: Calendar, ready: false },
  { id: "slack", name: "Slack", icon: MessagesSquare, ready: false },
  { id: "m365", name: "Microsoft 365", icon: Table2, ready: false },
  { id: "asana", name: "Asana", icon: Kanban, ready: false },
] as const;

export function CustomizePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("connectors");
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{t("nav.customize")}</h2>
        <div role="tablist" aria-label={t("nav.customize")} className="flex flex-wrap gap-1">
          {TABS.map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={cn("rounded-md px-2.5 py-1 text-[12.5px]", tab === id ? "bg-acc font-semibold text-acc-ink" : "text-mute hover:bg-acc-soft")}
            >
              {t(`customize.tabs.${id}`)}
            </button>
          ))}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[960px] gap-3">
          {tab === "skills" && <SkillsTab />}
          {tab === "connectors" && <Connectors />}
          {tab === "plugins" && <PluginsTab />}
          {tab === "prompts" && <PromptsCard bare />}
          {tab === "schedules" && <SchedulesCard bare />}
        </div>
      </div>
    </section>
  );
}

function Connectors() {
  const { t } = useTranslation();
  const settings = useAgent().data?.settings;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const connected: Record<string, boolean> = { notion: !!settings?.notion_token_set };
  const q = query.trim().toLowerCase();
  const items = CONNECTORS.filter((c) => !q || `${c.name} ${t(`customize.connectors.${c.id}`)}`.toLowerCase().includes(q));

  return (
    <>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("connectors.intro")}</p>
      <div className="relative max-w-sm">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-mute" />
        <Input type="search" className="w-full pl-8" aria-label={t("customize.search")} placeholder={t("customize.search")} value={query} onChange={(e) => setQuery(e.target.value)} />
      </div>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {items.map((c) => {
          const on = !!connected[c.id];
          return (
            <li key={c.id} className={cn("flex items-start gap-3 rounded-lg border border-line bg-panel p-3", !c.ready && "opacity-70")}>
              <span className="flex size-10 shrink-0 items-center justify-center rounded-md border border-line">
                <c.icon aria-hidden className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{c.name}</span>
                <span className="block text-[12.5px] text-mute wrap-anywhere">{t(`customize.connectors.${c.id}`)}</span>
              </span>
              {!c.ready ? (
                <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px] text-mute">{t("customize.soon")}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => setOpen(c.id)}
                  aria-label={t(on ? "customize.manage" : "customize.connect", { name: c.name })}
                  title={t(on ? "customize.manage" : "customize.connect", { name: c.name })}
                  className={cn(
                    "inline-flex size-8 shrink-0 items-center justify-center rounded-md border",
                    on ? "border-ok/40 bg-ok/15 text-ok" : "border-line hover:border-acc hover:bg-acc-soft",
                  )}
                >
                  {on ? <Check aria-hidden className="size-4" /> : <Plus aria-hidden className="size-4" />}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {items.length === 0 && <p className="text-[12.5px] text-mute">{t("customize.noMatch")}</p>}
      {open === "notion" && (
        <Dialog open onOpenChange={(o) => !o && setOpen(null)}>
          <DialogContent title="Notion" description={t("customize.connectors.notion")} className="w-[min(560px,94vw)]">
            <div className="px-[18px] py-3">
              <ConnectorsCard bare />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

