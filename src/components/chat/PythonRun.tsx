// "Run" under a Python block (Phase 11 item 85). The code runs in the Python sandbox (see
// lib/pythonSandbox.ts), with the chat's attached files in its working folder. The output stays
// under the block until the page is left; "Send to chat" puts it in the message box.
import { QueryClientContext } from "@tanstack/react-query";
import { useContext, useState } from "react";
import { useTranslation } from "react-i18next";
import { attachmentUrl } from "@/api/attachments";
import { useChat } from "@/api/chats";
import { usePythonStatus } from "@/api/python";
import { Button } from "@/components/ui/button";
import { type PythonFile, type PythonResult, runPython } from "@/lib/pythonSandbox";
import { useUi } from "@/stores/ui";

const MAX_FILE_BYTES = 20_000_000;

/** The message box listens for this (ChatPage) and adds the text to what is typed. */
export const COMPOSER_INSERT = "composer-insert";

export function outputText(r: PythonResult): string {
  return [r.stdout.trim(), r.stderr.trim(), r.error.trim()].filter(Boolean).join("\n\n");
}

export function PythonRun({ code }: { code: string }) {
  // an answer drawn outside the app (no query client), e.g. alone in a test: no Run button
  return useContext(QueryClientContext) ? <PythonRunInner code={code} /> : null;
}

function PythonRunInner({ code }: { code: string }) {
  const { t } = useTranslation();
  const status = usePythonStatus().data;
  const chatId = useUi((s) => s.selectedChatId);
  const chat = useChat(chatId).data;
  const setPage = useUi((s) => s.setPage);
  const [state, setState] = useState<"idle" | "loading" | "running">("idle");
  const [result, setResult] = useState<PythonResult | null>(null);

  if (!status) return null;
  if (!status.installed) {
    return (
      <p data-export-skip className="mt-1 text-[12px] text-mute">
        {t("python.notInstalled")}{" "}
        <button type="button" className="text-acc underline" onClick={() => setPage("settings")}>
          {t("python.openSettings")}
        </button>
      </p>
    );
  }

  const run = async () => {
    setState("loading");
    setResult(null);
    const files: PythonFile[] = [];
    for (const a of (chat?.messages ?? []).flatMap((m) => m.attachments ?? [])) {
      if (a.size > MAX_FILE_BYTES || files.some((f) => f.name === a.filename)) continue;
      try {
        const r = await fetch(attachmentUrl(a.id));
        if (r.ok) files.push({ name: a.filename, data: await r.arrayBuffer() });
      } catch {
        /* a file that cannot be read is left out */
      }
    }
    const out = await runPython(code, files, (s) => setState(s));
    setResult(out);
    setState("idle");
  };

  const busy = state !== "idle";
  const error = result?.error.startsWith("TIMEOUT") ? t("python.timeout", { seconds: result.error.split(" ")[1] }) : result?.error;
  return (
    <div data-export-skip className="mt-1 grid gap-1.5 text-[12.5px]">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" disabled={busy} onClick={() => void run()}>
          {busy ? t(state === "loading" ? "python.loading" : "python.running") : t("python.run")}
        </Button>
        <span className="text-mute">{t("python.hint")}</span>
      </div>
      {result && (
        <div className="grid gap-1.5 rounded-md border border-line p-2" role="region" aria-label={t("python.output")}>
          {result.stdout && <pre className="max-h-72 overflow-auto font-mono text-xs whitespace-pre-wrap wrap-anywhere">{result.stdout}</pre>}
          {result.stderr && <pre className="max-h-40 overflow-auto font-mono text-xs whitespace-pre-wrap text-warn wrap-anywhere">{result.stderr}</pre>}
          {error && <pre className="max-h-40 overflow-auto font-mono text-xs whitespace-pre-wrap text-rec wrap-anywhere">{error}</pre>}
          {result.images.map((png, i) => (
            <img key={i} alt={t("python.figure", { n: i + 1 })} src={`data:image/png;base64,${png}`} className="max-w-full rounded bg-white" />
          ))}
          {!result.stdout && !result.stderr && !error && !result.images.length && <span className="text-mute">{t("python.noOutput")}</span>}
          {outputText(result) && (
            <div>
              <Button
                size="sm"
                onClick={() =>
                  window.dispatchEvent(
                    new CustomEvent(COMPOSER_INSERT, { detail: t("python.outputForChat", { output: outputText(result).slice(0, 8000) }) }),
                  )
                }
              >
                {t("python.sendToChat")}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
