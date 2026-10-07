import { Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ToolCallRecord } from "@/api/agent";
import { errorText } from "@/api/client";
import { formatNumber } from "@/lib/format";
import { ArgsBlock, PreviewList, StatusPill, TierPill, toolName } from "./parts";

/** A tool call under an answer (or in the Activity log): collapsed to tool, tier and status. */
export function ToolCallCard({ call, header }: { call: ToolCallRecord; header?: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  return (
    <details className="rounded-md border border-line text-[12.5px]">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-2.5 py-1.5">
        <Wrench className="size-3.5 text-mute" aria-hidden />
        <span className="font-semibold">{toolName(t, call.tool)}</span>
        <TierPill tier={call.tier} />
        <StatusPill status={call.status} />
        {header}
      </summary>
      <div className="grid gap-2 border-t border-line px-2.5 py-2">
        <PreviewList preview={call.preview} />
        <ArgsBlock call={call} />
        {call.error && <p className="text-rec wrap-anywhere">{errorText(t, call.error.code, call.error.params)}</p>}
        {call.result_summary && (
          <div>
            <div className="text-mute">{t("agent.result")}</div>
            <pre className="mt-1 max-h-48 overflow-auto rounded-md border border-line bg-bg p-2 text-xs whitespace-pre-wrap wrap-anywhere">
              {call.result_summary}
            </pre>
          </div>
        )}
        <div className="flex flex-wrap gap-x-3 text-xs text-mute">
          {call.decision && <span>{t(`agent.decidedBy.${call.decision}`)}</span>}
          {call.source === "voice" && <span>{t("agent.fromVoice")}</span>}
          {call.tainted && <span>{t("agent.afterUntrusted")}</span>}
          {call.duration_ms != null && (
            <span>{t("message.seconds", { value: formatNumber(call.duration_ms / 1000, i18n.language) })}</span>
          )}
        </div>
      </div>
    </details>
  );
}
