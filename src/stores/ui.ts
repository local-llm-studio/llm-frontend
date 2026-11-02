import { create } from "zustand";

// Pages by mode: Chat holds chatting and what chats use; Create & Train
// ("studio") holds building and testing AIs. Only pages that exist are listed.
export type Mode = "chat" | "studio";
export const MODES: Mode[] = ["chat", "studio"];
export type ChatPageName = "chat" | "look" | "video" | "projects" | "pinned" | "memory" | "knowledge" | "review" | "models" | "customize";
export type StudioPageName = "overview" | "myai" | "data" | "voices" | "compare" | "evals" | "stats" | "board" | "tasks";
export type Page = ChatPageName | StudioPageName | "settings";
export type SettingsTab = "general" | "providers" | "myai" | "voice" | "system" | "agent" | "data" | "updates";
export type ChatDialog = "rename" | "tags" | "delete" | "share";
export type ProjectTab = "overview" | "chats" | "notes" | "files" | "settings";

export const CHAT_PAGES: Page[] = ["chat", "look", "video", "projects", "pinned", "memory", "knowledge", "review", "models", "customize"];
export const STUDIO_PAGES: Page[] = ["overview", "myai", "data", "voices", "compare", "evals", "stats", "board", "tasks"];
export const modeOf = (page: Page): Mode | null => (page === "settings" ? null : STUDIO_PAGES.includes(page) ? "studio" : "chat");

interface UiState {
  page: Page;
  /** The mode shown in the switcher; Settings keeps the mode you came from. */
  mode: Mode;
  /** The last page used in each mode, so switching back returns there. */
  lastPage: Record<Mode, Page>;
  settingsTab: SettingsTab;
  /** Settings > Agent: the settings or the Activity log. */
  agentView: "settings" | "activity";
  selectedChatId: string | null;
  /** Projects page: the open project, its tab, and the chat open in it (the Chats page keeps its own) */
  projectId: string | null;
  projectTab: ProjectTab;
  projectChatId: string | null;
  /** the note to open on the project's Notes tab (a search result) */
  projectNoteId: string | null;
  openProject: (id: string | null, tab?: ProjectTab) => void;
  openProjectNote: (projectId: string, noteId: string) => void;
  setProjectTab: (tab: ProjectTab) => void;
  /** opens a project's chat on the Projects page (null: the project's chats, none open) */
  openProjectChat: (projectId: string, chatId: string | null, focusMessageId?: string | null) => void;
  /** Open dialog for a chat from the chat menu, if any. */
  dialog: { kind: ChatDialog; chatId: string } | null;
  /** Message to scroll to after opening a chat from search. */
  focusMessageId: string | null;
  setPage: (page: Page) => void;
  setMode: (mode: Mode) => void;
  openSettings: (tab?: SettingsTab, agentView?: "settings" | "activity") => void;
  selectChat: (id: string | null, focusMessageId?: string | null) => void;
  /** Evaluate page: open this set and run (e.g. "Compare versions" from My AI). */
  evalFocus: { setId: string; runId: string } | null;
  openEval: (setId: string, runId: string) => void;
  /** Training data page: the AI whose data is shown. */
  dataAiId: string | null;
  /** The chat panel as last switched in this session; wins over the saved setting, so the switch
   * works even when saving fails (e.g. a backend that does not know the setting yet). */
  chatPanel: boolean | null;
  chatList: boolean | null;
  openData: (aiId: string | null) => void;
  openDialog: (kind: ChatDialog, chatId: string) => void;
  /** Narrow windows and phones: the chat list slides in over the page. */
  listOpen: boolean;
  setListOpen: (open: boolean) => void;
  /** phones and narrow windows: the chat's settings panel as a drawer from the right */
  panelDrawer: boolean;
  /** training board: the runs "Open in board" chose (ai_id/run), until the user picks others */
  boardRuns: string[] | null;
  openBoard: (runs: string[]) => void;
  setPanelDrawer: (open: boolean) => void;
  closeDialog: () => void;
}

export const useUi = create<UiState>((set, get) => ({
  page: "chat",
  mode: "chat",
  lastPage: { chat: "chat", studio: "overview" },
  settingsTab: "general",
  agentView: "settings",
  selectedChatId: null,
  projectId: null,
  projectTab: "overview",
  projectChatId: null,
  projectNoteId: null,
  openProject: (projectId, tab = "overview") => set({ projectId, projectTab: tab, projectChatId: null }),
  openProjectNote: (projectId, projectNoteId) =>
    set({
      projectId,
      projectNoteId,
      projectTab: "notes",
      page: "projects",
      mode: "chat",
      lastPage: { ...get().lastPage, chat: "projects" },
      listOpen: false,
    }),
  setProjectTab: (projectTab) => set({ projectTab }),
  openProjectChat: (projectId, projectChatId, focusMessageId = null) =>
    set({
      projectId,
      projectChatId,
      projectTab: "chats",
      focusMessageId,
      page: "projects",
      mode: "chat",
      lastPage: { ...get().lastPage, chat: "projects" },
      listOpen: false,
      panelDrawer: false,
    }),
  dialog: null,
  focusMessageId: null,
  setPage: (page) => {
    const mode = modeOf(page);
    if (mode) set({ page, mode, lastPage: { ...get().lastPage, [mode]: page } });
    else set({ page });
  },
  setMode: (mode) => set({ mode, page: get().lastPage[mode] }),
  openSettings: (tab, agentView) =>
    set({ page: "settings", settingsTab: tab ?? get().settingsTab, agentView: agentView ?? "settings" }),
  evalFocus: null,
  openEval: (setId, runId) =>
    set({ evalFocus: { setId, runId }, page: "evals", mode: "studio", lastPage: { ...get().lastPage, studio: "evals" } }),
  dataAiId: null,
  chatPanel: null,
  chatList: null,
  openData: (dataAiId) =>
    set({ dataAiId, page: "data", mode: "studio", lastPage: { ...get().lastPage, studio: "data" } }),
  selectChat: (selectedChatId, focusMessageId = null) =>
    set({ selectedChatId, focusMessageId, page: "chat", mode: "chat", lastPage: { ...get().lastPage, chat: "chat" }, listOpen: false, panelDrawer: false }),
  listOpen: false,
  setListOpen: (listOpen) => set({ listOpen }),
  panelDrawer: false,
  boardRuns: null,
  openBoard: (boardRuns) => {
    set({ boardRuns });
    get().setPage("board");
  },
  setPanelDrawer: (panelDrawer) => set({ panelDrawer }),
  openDialog: (kind, chatId) => set({ dialog: { kind, chatId } }),
  closeDialog: () => set({ dialog: null }),
}));

/** The chat shown now: a project's on the Projects page, else the Chats page's. */
export const activeChatId = (s: UiState): string | null =>
  s.page === "projects" ? (s.projectId ? s.projectChatId : null) : s.selectedChatId;
