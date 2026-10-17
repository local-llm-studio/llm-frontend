// Present only inside the desktop app (llm-desktop/src/preload.cjs); undefined in a browser.
interface DesktopBridge {
  onMicToggle(callback: () => void): () => void;
  applySettings(): Promise<{ shortcut: string | null; shortcutOk: boolean }>;
  openInstaller(): Promise<{ opened: boolean; error?: string }>;
  /** Phase 13: bring the window to the front (the wake phrase was heard). Older apps lack it. */
  show?(): Promise<boolean>;
}

interface Window {
  desktop?: DesktopBridge;
}
