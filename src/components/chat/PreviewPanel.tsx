// Live preview of an html/svg answer block (Phase 11 item 82). The page runs in the backend's
// sandbox page inside <iframe sandbox="allow-scripts">: an opaque origin with no network, so it
// cannot read this app, its storage or the API. The content goes in by postMessage only.
import { RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { IconButton } from "./IconButton";

export const PREVIEW_SRC = "/api/sandbox/preview";

/** The page to show: an SVG alone is centred on an empty page. */
export function previewDocument(language: string, code: string): string {
  if (language === "svg" || (language === "xml" && code.trimStart().startsWith("<svg"))) {
    return `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;display:grid;place-items:center;min-height:100vh">${code}</body></html>`;
  }
  return code;
}

export function canPreview(language: string | null, code: string): boolean {
  return language === "html" || language === "svg" || (language === "xml" && code.trimStart().startsWith("<svg"));
}

export function PreviewPanel({ html, onClose }: { html: string; onClose: () => void }) {
  const { t } = useTranslation();
  const frame = useRef<HTMLIFrameElement>(null);
  const [run, setRun] = useState(0); // a new key reloads the frame (Reload)

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      // only the frame we opened, and only its "ready" signal
      if (e.source !== frame.current?.contentWindow || e.data?.type !== "sandbox-ready") return;
      frame.current?.contentWindow?.postMessage({ type: "render", html }, "*"); // opaque origin: "*"
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [html, run]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return createPortal(
    <div
      role="dialog"
      aria-label={t("chat.preview")}
      className="fixed inset-y-0 right-0 z-40 flex w-[min(760px,92vw)] flex-col border-l border-line bg-panel shadow-xl"
    >
      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <span className="flex-1 font-semibold">{t("chat.preview")}</span>
        <span className="text-[12px] text-mute">{t("chat.previewHint")}</span>
        <IconButton label={t("chat.previewReload")} onClick={() => setRun((n) => n + 1)}>
          <RotateCw className="size-4" />
        </IconButton>
        <IconButton label={t("chat.previewClose")} onClick={onClose}>
          <X className="size-4" />
        </IconButton>
      </div>
      <iframe
        key={run}
        ref={frame}
        title={t("chat.preview")}
        src={PREVIEW_SRC}
        sandbox="allow-scripts"
        referrerPolicy="no-referrer"
        className="min-h-0 flex-1 bg-white"
      />
    </div>,
    document.body,
  );
}
