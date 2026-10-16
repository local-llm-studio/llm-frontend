// A ```mermaid block drawn as a diagram (Phase 11 item 81). Mermaid is loaded only when a diagram
// is shown. securityLevel "strict" makes Mermaid sanitize its SVG (DOMPurify) and turns off
// clicks and HTML labels, so the model's text cannot add scripts or links to the page.
import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";

type Drawn = { svg: string } | { error: string } | null;

let ready: Promise<typeof import("mermaid").default> | null = null;

function load(dark: boolean) {
  ready ??= import("mermaid").then((m) => m.default);
  return ready.then((mermaid) => {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: dark ? "dark" : "default",
      htmlLabels: false,
      flowchart: { htmlLabels: false },
      fontFamily: "inherit",
    });
    return mermaid;
  });
}

export function Diagram({ code, codeBlock }: { code: string; codeBlock: React.ReactNode }) {
  const { t } = useTranslation();
  const id = "mmd-" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const [drawn, setDrawn] = useState<Drawn>(null);
  const [showCode, setShowCode] = useState(false);

  useEffect(() => {
    let stale = false;
    // wait until the text stops changing (the answer may still be streaming)
    const timer = setTimeout(async () => {
      try {
        const mermaid = await load(document.documentElement.classList.contains("dark"));
        const { svg } = await mermaid.render(id, code);
        if (!stale) setDrawn({ svg });
      } catch (e) {
        if (!stale) setDrawn({ error: e instanceof Error ? e.message : String(e) });
        document.getElementById("d" + id)?.remove(); // Mermaid leaves its error drawing behind
      }
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [code, id]);

  if (drawn === null || "error" in drawn) {
    return (
      <div>
        {codeBlock}
        {drawn && <p className="text-[12px] text-rec wrap-anywhere">{t("chat.diagramError", { error: drawn.error.slice(0, 200) })}</p>}
      </div>
    );
  }
  return (
    <div className="my-2 rounded-lg border border-line">
      <div data-export-skip className="flex justify-end border-b border-line px-2 py-1">
        <Button size="sm" variant="ghost" onClick={() => setShowCode((v) => !v)}>
          {t(showCode ? "chat.diagramShow" : "chat.diagramCode")}
        </Button>
      </div>
      {showCode ? (
        <div className="px-2">{codeBlock}</div>
      ) : (
        // the SVG was sanitized by Mermaid (securityLevel "strict")
        <div role="img" aria-label={t("chat.diagram")} className="overflow-auto p-3 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: drawn.svg }} />
      )}
    </div>
  );
}
