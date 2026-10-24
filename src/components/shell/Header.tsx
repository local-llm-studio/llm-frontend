import { Check, ChevronDown, Menu, Monitor, Moon, Settings, ShieldAlert, Sun } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAgent } from "@/api/agent";
import { type Theme, useChatList, useSettings, useUpdateSettings } from "@/api/settings";
import { useNarrow } from "@/lib/useNarrow";
import { cn } from "@/lib/utils";
import { MODES, useUi } from "@/stores/ui";

const NEXT_THEME: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };
const THEME_ICON = { system: Monitor, light: Sun, dark: Moon };

/** App name, the mode switcher, and what applies to every mode: Agent badge, theme, Settings. */
export function Header() {
  const { t } = useTranslation();
  const { page, openSettings, listOpen, setListOpen } = useUi();
  const narrow = useNarrow();
  const [listShown, setListShown] = useChatList();
  // wide windows: ☰ shows or hides the chat list beside the page (chats and projects only)
  const withList = page === "chat" || page === "projects";
  const theme = useSettings().data?.values["ui.theme"] ?? "system";
  const update = useUpdateSettings();
  const agentOn = useAgent().data?.settings.enabled;
  const ThemeIcon = THEME_ICON[theme];

  return (
    <header className="col-span-full flex items-center gap-3 border-b border-white/10 bg-rail px-3 text-rail-ink">
      {/* narrow windows and phones: the page icons and the chat list are not beside the page */}
      <button
        type="button"
        className={cn("grid size-8 place-items-center rounded hover:bg-white/10", !withList && "min-[900px]:hidden")}
        aria-label={t(narrow ? "header.menu" : listShown ? "chatList.hide" : "chatList.show")}
        aria-expanded={narrow ? listOpen : listShown}
        title={t(narrow ? "header.menu" : listShown ? "chatList.hide" : "chatList.show")}
        onClick={() => (narrow ? setListOpen(!listOpen) : setListShown(!listShown))}
      >
        <Menu className="size-4" aria-hidden />
      </button>
      <span className="text-[13px] font-semibold whitespace-nowrap max-[599px]:hidden">{t("app.name")}</span>
      <ModeSwitcher />
      <span className="flex-1" />
      {agentOn && (
        <button
          type="button"
          onClick={() => openSettings("agent", "activity")}
          className="flex items-center gap-1 rounded-sm bg-warn px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap text-black"
          title={t("header.agentHint")}
        >
          <ShieldAlert className="size-3.5" aria-hidden />
          {/* phones: the shield alone (the name stays for screen readers) */}
          <span className="max-[599px]:sr-only">{t("header.agent")}</span>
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

/** Dropdown with one line per mode. Arrow keys move, Enter picks, Esc closes; Alt+1 / Alt+2
 * switch from anywhere (see App.tsx). */
function ModeSwitcher() {
  const { t } = useTranslation();
  const { page, mode, setMode } = useUi();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) items.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };
  const pick = (i: number) => {
    setMode(MODES[i]);
    close();
  };
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a + (e.key === "ArrowDown" ? 1 : MODES.length - 1)) % MODES.length);
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      setActive(e.key === "Home" ? 0 : MODES.length - 1);
    } else if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      close();
    }
  };
  const label = t(`header.mode.${mode}`);

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        title={t("header.switchMode", { mode: label })}
        onClick={() => (setActive(MODES.indexOf(mode)), setOpen(!open))}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setActive(MODES.indexOf(mode));
            setOpen(true);
          }
        }}
        className={cn(
          "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px] font-semibold whitespace-nowrap",
          page === "settings" ? "bg-black/20 hover:bg-white/10" : "bg-acc text-acc-ink",
        )}
      >
        {label}
        <ChevronDown className="size-3.5" aria-hidden />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t("header.modes")}
          onKeyDown={onMenuKey}
          className="absolute top-full left-0 z-50 mt-1 grid w-72 max-w-[calc(100vw-1rem)] gap-0.5 rounded-md border border-line bg-panel p-1 text-ink shadow-lg"
        >
          {MODES.map((m, i) => (
            <button
              key={m}
              ref={(el) => {
                items.current[i] = el;
              }}
              type="button"
              role="menuitemradio"
              aria-checked={mode === m}
              tabIndex={i === active ? 0 : -1}
              onClick={() => pick(i)}
              onMouseEnter={() => setActive(i)}
              className={cn("flex items-start gap-2 rounded px-2.5 py-2 text-left", i === active && "bg-acc-soft")}
            >
              <Check className={cn("mt-0.5 size-4 shrink-0", mode !== m && "invisible")} aria-hidden />
              <span className="grid min-w-0">
                <span className="text-[13px] font-semibold">
                  {t(`header.mode.${m}`)} <span className="font-normal text-mute max-[899px]:hidden">Alt+{i + 1}</span>
                </span>
                <span className="text-[12px] text-mute wrap-anywhere">{t(`header.modeHint.${m}`)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
