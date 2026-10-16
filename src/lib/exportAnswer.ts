// Files made from an answer, in the browser (Phase 11 item 87). They start from the answer as it
// is drawn on screen (already safe: react-markdown never renders raw HTML), minus the buttons.
// Exported HTML gets a CSP that blocks scripts and remote loads, like shared chats.
// Word and Excel are in exportOffice.ts, loaded only when needed.

const CSP = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
const STYLE = `body{font-family:"Noto Sans","Noto Sans Lao","Noto Sans Thai",system-ui,sans-serif;max-width:860px;margin:24px auto;padding:0 16px;line-height:1.55;color:#1b2430}
table{border-collapse:collapse;margin:12px 0;width:100%}th,td{border:1px solid #c9d1d9;padding:6px 10px;text-align:left;vertical-align:top}th{background:#f1f4f7}
pre{background:#f6f8fa;padding:10px;border-radius:6px;overflow:auto;white-space:pre-wrap}code{font-family:Consolas,monospace}
hr{border:0;border-top:1px solid #c9d1d9}blockquote{border-left:3px solid #c9d1d9;margin:0;padding-left:12px;color:#57606a}svg{max-width:100%;height:auto}`;

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** A file name from the first words of the answer. */
export function baseName(text: string): string {
  const first = text.split("\n").find((l) => l.replace(/[#*_`>[\]()|\-\s]/g, "")) ?? "";
  const words = first.replace(/[#*_`>[\]()|\\/:*?"<>]/g, " ").split(/\s+/).filter(Boolean).slice(0, 6).join(" ");
  const safe = words.slice(0, 60).trim();
  return safe || "answer";
}

/** The drawn answer without buttons, run outputs and the screen-only half of formulas. */
export function cleanClone(container: HTMLElement): HTMLElement {
  const copy = container.cloneNode(true) as HTMLElement;
  copy.querySelectorAll("button, [data-export-skip], .katex-html, script, iframe").forEach((n) => n.remove());
  return copy;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function htmlDocument(container: HTMLElement, title: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${CSP}"><title>${esc(title)}</title><style>${STYLE}</style></head><body>${cleanClone(container).innerHTML}</body></html>`;
}

/** Print to PDF: the page goes into a hidden frame and the browser's print dialog opens. */
export function printDocument(html: string) {
  const frame = document.createElement("iframe");
  frame.style.position = "fixed";
  frame.style.width = "0";
  frame.style.height = "0";
  frame.style.border = "0";
  frame.srcdoc = html;
  frame.onload = () => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  };
  document.body.appendChild(frame);
}

// --- tables ------------------------------------------------------------------------------

export function tableRows(table: HTMLTableElement): string[][] {
  return [...table.rows].map((r) => [...r.cells].map((c) => (c.textContent ?? "").replace(/\s+/g, " ").trim()));
}

export function csv(rows: string[][]): string {
  const cell = (v: string) => (/[",\n\r]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"` : v);
  // a BOM so Excel reads Lao and Thai as UTF-8; a leading = + - @ is quoted as text (no formula)
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

