import { describe, expect, it } from "vitest";
import { chatShortcut } from "@/lib/chatShortcuts";

const key = (code: string, mods: Partial<Record<"altKey" | "ctrlKey" | "metaKey" | "shiftKey", boolean>> = {}) => ({
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  code,
  ...mods,
});

describe("chat shortcuts", () => {
  it("maps Alt+N, Alt+R and Alt+P by the physical key", () => {
    expect(chatShortcut(key("KeyN", { altKey: true }))).toBe("newChat");
    expect(chatShortcut(key("KeyR", { altKey: true }))).toBe("answerAgain");
    expect(chatShortcut(key("KeyP", { altKey: true }))).toBe("togglePanel");
  });

  it("ignores other modifiers and plain typing", () => {
    expect(chatShortcut(key("KeyN"))).toBeNull();
    expect(chatShortcut(key("KeyN", { altKey: true, ctrlKey: true }))).toBeNull(); // AltGr on some layouts
    expect(chatShortcut(key("KeyN", { altKey: true, shiftKey: true }))).toBeNull();
    expect(chatShortcut(key("KeyX", { altKey: true }))).toBeNull();
  });
});
