import { create } from "zustand";

// Only pages that exist in the current phase are listed; later phases add theirs.
export type Page = "chat" | "settings";

interface UiState {
  page: Page;
  selectedChatId: string | null;
  setPage: (page: Page) => void;
  selectChat: (id: string | null) => void;
}

export const useUi = create<UiState>((set) => ({
  page: "chat",
  selectedChatId: null,
  setPage: (page) => set({ page }),
  selectChat: (selectedChatId) => set({ selectedChatId, page: "chat" }),
}));
