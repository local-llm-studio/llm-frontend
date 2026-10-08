// Present only inside the desktop app (llm-desktop/src/preload.cjs); undefined in a browser.
interface DesktopBridge {
  onMicToggle(callback: () => void): () => void;
  applySettings(): Promise<{ shortcut: string | null; shortcutOk: boolean }>;
}

interface Window {
  desktop?: DesktopBridge;
}
