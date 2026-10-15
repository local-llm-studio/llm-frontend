// Chat page keyboard shortcuts. Alt+letter, matched by the physical key (e.code), so they also
// work with a Lao or Thai keyboard layout; Alt+1 / Alt+2 (modes) are in shell/modeHooks.ts.

export type ChatShortcut = "newChat" | "answerAgain" | "togglePanel";

export const CHAT_SHORTCUTS: Record<ChatShortcut, { code: string; label: string }> = {
  newChat: { code: "KeyN", label: "Alt+N" },
  answerAgain: { code: "KeyR", label: "Alt+R" },
  togglePanel: { code: "KeyP", label: "Alt+P" },
};

export function chatShortcut(e: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "code">): ChatShortcut | null {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  const hit = (Object.keys(CHAT_SHORTCUTS) as ChatShortcut[]).find((k) => CHAT_SHORTCUTS[k].code === e.code);
  return hit ?? null;
}
