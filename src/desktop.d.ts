// Present only inside the desktop app (llm-desktop/src/preload.cjs); undefined in a browser.
interface DesktopBridge {
  onMicToggle(callback: () => void): () => void;
  applySettings(): Promise<{ shortcut: string | null; shortcutOk: boolean }>;
  openInstaller(): Promise<{ opened: boolean; error?: string }>;
}

interface Window {
  desktop?: DesktopBridge;
}
