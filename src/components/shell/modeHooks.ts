import { useEffect, useRef } from "react";
import { type SettingsValues, useSettings, useUpdateSettings } from "@/api/settings";
import {
  CHAT_PAGES,
  type ChatPageName,
  MODES,
  type Page,
  type SettingsTab,
  STUDIO_PAGES,
  type StudioPageName,
  useUi,
} from "@/stores/ui";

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
    // the restored page replaces the start entry: Back does not lead to a page never shown
    withoutHistory(() => {
      if (page === "chat" && current === "chat") useUi.setState({ mode: savedMode, page: pages[savedMode], lastPage: pages });
      else useUi.setState({ lastPage: { ...pages, [current]: last[current] } });
    });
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

// --- Browser Back / Forward ------------------------------------------------------------------
// Pages are app state, not URLs. Without history entries the browser's Back left the app (and
// lost unsaved input). Each page change pushes an entry holding the page (and the Settings tab);
// Back and Forward bring that page back. The URL does not change: the last page already comes
// back after a restart through the settings above.

const NAV_KEY = "llmStudioNav";
type NavEntry = { page: Page; settingsTab: SettingsTab; agentView: "settings" | "activity" };
let applying = false; // a change made by Back/Forward or a restore: no new entry

const entryOf = (s: NavEntry): NavEntry =>
  s.page === "settings" ? { page: s.page, settingsTab: s.settingsTab, agentView: s.agentView } : { page: s.page, settingsTab: "general", agentView: "settings" };
const keyOf = (e: NavEntry) => (e.page === "settings" ? `settings/${e.settingsTab}/${e.agentView}` : e.page);
const isPage = (v: unknown): v is Page => typeof v === "string" && (v === "settings" || CHAT_PAGES.includes(v as Page) || STUDIO_PAGES.includes(v as Page));

function replaceEntry() {
  window.history.replaceState({ ...(window.history.state ?? {}), [NAV_KEY]: entryOf(useUi.getState()) }, "");
}

/** Change pages without adding a history entry; the current entry takes the new page. */
export function withoutHistory(change: () => void) {
  applying = true;
  try {
    change();
  } finally {
    applying = false;
  }
  replaceEntry();
}

export function useHistoryNav() {
  useEffect(() => {
    replaceEntry();
    let last = keyOf(entryOf(useUi.getState()));
    const unsubscribe = useUi.subscribe((state) => {
      const entry = entryOf(state);
      const key = keyOf(entry);
      if (key === last) return;
      last = key;
      if (!applying) window.history.pushState({ [NAV_KEY]: entry }, "");
    });
    const onPop = (e: PopStateEvent) => {
      const entry = (e.state as Record<string, Partial<NavEntry>> | null)?.[NAV_KEY];
      if (!entry || !isPage(entry.page)) return; // not ours: leave it to the browser
      const ui = useUi.getState();
      applying = true;
      try {
        if (entry.page === "settings") ui.openSettings(entry.settingsTab, entry.agentView);
        else ui.setPage(entry.page);
      } finally {
        applying = false;
      }
    };
    window.addEventListener("popstate", onPop);
    return () => {
      unsubscribe();
      window.removeEventListener("popstate", onPop);
    };
  }, []);
}
