import { useEffect, useRef } from "react";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import { CHAT_PAGES, type ChatPageName, MODES, type Page, STUDIO_PAGES, type StudioPageName, useUi } from "@/stores/ui";

type Saved = Pick<SettingsValues, "ui.mode" | "ui.page.chat" | "ui.page.studio">;

/** The last mode and the last page in each mode come back after a restart (settings ui.*).
 * Saves only what changed since the last save, so a slow or failed request cannot loop. */
export function useRememberMode() {
  const values = useSettings().data?.values;
  const { mutate } = useUpdateSettings();
  const { mode, lastPage } = useUi();
  const saved = useRef<Saved | null>(null);

  useEffect(() => {
    if (!values || saved.current) return;
    const { page, mode: current, lastPage: last } = useUi.getState();
    // A saved page that no longer exists (e.g. a removed page) falls back to the default.
    const pick = (saved: Page | undefined, list: Page[], fallback: Page) => (saved && list.includes(saved) ? saved : fallback);
    const pages = {
      chat: pick(values["ui.page.chat"], CHAT_PAGES, last.chat),
      studio: pick(values["ui.page.studio"], STUDIO_PAGES, last.studio),
    };
    const savedMode = values["ui.mode"] && MODES.includes(values["ui.mode"]) ? values["ui.mode"] : "chat";
    saved.current = { "ui.mode": savedMode, "ui.page.chat": pages.chat as ChatPageName, "ui.page.studio": pages.studio as StudioPageName };
    // Only on a fresh start: if the user already moved (e.g. opened a chat), keep where they are.
    if (page === "chat" && current === "chat") useUi.setState({ mode: savedMode, page: pages[savedMode], lastPage: pages });
    else useUi.setState({ lastPage: { ...pages, [current]: last[current] } });
  }, [values]);

  useEffect(() => {
    if (!saved.current) return;
    const now: Saved = { "ui.mode": mode, "ui.page.chat": lastPage.chat as ChatPageName, "ui.page.studio": lastPage.studio as StudioPageName };
    const changes = Object.fromEntries(
      Object.entries(now).filter(([k, v]) => saved.current?.[k as keyof Saved] !== v),
    ) as Partial<Saved>;
    if (!Object.keys(changes).length) return;
    saved.current = now;
    mutate(changes);
  }, [mode, lastPage, mutate]);
}

/** Alt+1 / Alt+2 switch modes from anywhere, as in the mode menu. */
export function useModeShortcuts() {
  const setMode = useUi((s) => s.setMode);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const i = ["Digit1", "Digit2"].indexOf(e.code);
      if (i < 0 || !MODES[i]) return;
      e.preventDefault();
      setMode(MODES[i]);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [setMode]);
}
