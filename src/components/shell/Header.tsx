import { Monitor, Moon, Settings, ShieldAlert, Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useAgent } from "@/api/agent";
import { type Theme, useSettings, useUpdateSettings } from "@/api/settings";
import { cn } from "@/lib/utils";
import { type Mode, useUi } from "@/stores/ui";

const MODES: Mode[] = ["chat", "lab"];
const NEXT_THEME: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon };

/** App name, the mode switcher, and what applies to every mode: Agent badge, theme, Settings. */
export function Header() {
  const { t } = useTranslation();
  const { page, mode, setMode, openSettings } = useUi();
  const theme = useSettings().data?.values["ui.theme"] ?? "system";
  const update = useUpdateSettings();
  const agentOn = useAgent().data?.settings.enabled;
  const ThemeIcon = THEME_ICON[theme];

  return (
    <header className="col-span-full flex items-center gap-3 border-b border-white/10 bg-rail px-3 text-rail-ink">
      <span className="text-[13px] font-semibold whitespace-nowrap">{t("app.name")}</span>
      <div role="tablist" aria-label={t("header.modes")} className="flex rounded-md bg-black/20 p-0.5">
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={page !== "settings" && mode === m}
            onClick={() => setMode(m)}
            className={cn(
              "rounded px-3 py-1 text-[12.5px]",
              page !== "settings" && mode === m ? "bg-acc font-semibold text-acc-ink" : "hover:bg-white/10",
            )}
          >
            {t(`header.mode.${m}`)}
          </button>
        ))}
      </div>
      <span className="flex-1" />
      {agentOn && (
        <button
          type="button"
          onClick={() => openSettings("agent", "activity")}
          className="flex items-center gap-1 rounded-sm bg-warn px-1.5 py-0.5 text-xs font-semibold text-black"
          title={t("header.agentHint")}
        >
          <ShieldAlert className="size-3.5" aria-hidden />
          {t("header.agent")}
        </button>
      )}
      <button
        type="button"
        className="grid size-8 place-items-center rounded hover:bg-white/10"
        aria-label={t("header.theme", { theme: t(`settings.themes.${theme}`) })}
        title={t("header.theme", { theme: t(`settings.themes.${theme}`) })}
        onClick={() => update.mutate({ "ui.theme": NEXT_THEME[theme] })}
      >
        <ThemeIcon className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-current={page === "settings" ? "page" : undefined}
        aria-label={t("nav.settings")}
        title={t("nav.settings")}
        className={cn("grid size-8 place-items-center rounded", page === "settings" ? "bg-acc text-acc-ink" : "hover:bg-white/10")}
        onClick={() => openSettings()}
      >
        <Settings className="size-4" aria-hidden />
      </button>
    </header>
  );
}
