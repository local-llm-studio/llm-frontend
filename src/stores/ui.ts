import { create } from "zustand";

// Only pages that exist in the current phase are listed; later phases add theirs.
export type Page = "chat" | "compare" | "knowledge" | "models" | "review" | "activity" | "stats" | "templates" | "memory" | "evals" | "settings";
export type ChatDialog = "rename" | "tags" | "delete" | "share";

interface UiState {
  page: Page;
  selectedChatId: string | null;
  /** Open dialog for a chat from the chat menu, if any. */
  dialog: { kind: ChatDialog; chatId: string } | null;
  /** Message to scroll to after opening a chat from search. */
  focusMessageId: string | null;
  setPage: (page: Page) => void;
  selectChat: (id: string | null, focusMessageId?: string | null) => void;
  openDialog: (kind: ChatDialog, chatId: string) => void;
  closeDialog: () => void;
}

export const useUi = create<UiState>((set) => ({
  page: "chat",
  selectedChatId: null,
  dialog: null,
  focusMessageId: null,
  setPage: (page) => set({ page }),
  selectChat: (selectedChatId, focusMessageId = null) => set({ selectedChatId, focusMessageId, page: "chat" }),
  openDialog: (kind, chatId) => set({ dialog: { kind, chatId } }),
  closeDialog: () => set({ dialog: null }),
}));
