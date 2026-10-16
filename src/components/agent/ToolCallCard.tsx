import { Undo2, Wrench } from "lucide-react";
import { useTranslation } from "react-i18next";
import { type ToolCallRecord, useUndoCall } from "@/api/agent";
import { errorMessage, errorText } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { useStream } from "@/stores/stream";
import { ArgsBlock, PreviewList, StatusPill, TierPill, toolName } from "./parts";

/** A tool call under an answer (or in the Activity log): collapsed to tool, tier and status. */
export function ToolCallCard({ call, header }: { call: ToolCallRecord; header?: React.ReactNode }) {
  const { t, i18n } = useTranslation();
  const images = useStream((s) => s.clientImages[call.id]); // run_python charts, this session
  return (
    <details className="rounded-md border border-line text-[12.5px]">
      <summary className="flex cursor-pointer flex-wrap items-center gap-2 px-2.5 py-1.5">
        <Wrench className="size-3.5 text-mute" aria-hidden />
        <span className="font-semibold">{toolName(t, call.tool)}</span>
        <TierPill tier={call.tier} />
        <StatusPill status={call.status} />
        {call.undo === "undone" && <Pill>{t("agent.undone")}</Pill>}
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
        {images?.map((png, i) => (
          <img key={i} alt={t("python.figure", { n: i + 1 })} src={`data:image/png;base64,${png}`} className="max-w-full rounded bg-white" />
        ))}
        {call.undo === "available" && <UndoButton callId={call.id} />}
        {call.undo === "unavailable" && <p className="text-xs text-mute wrap-anywhere">{t("agent.undoPruned")}</p>}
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

/** Put back what this finished file change did (only rendered when it can be undone). */
function UndoButton({ callId }: { callId: string }) {
  const { t } = useTranslation();
  const undo = useUndoCall();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" disabled={undo.isPending} title={t("agent.undoHint")} onClick={() => undo.mutate(callId)}>
        <Undo2 aria-hidden className="size-3.5" />
        {t("agent.undo")}
      </Button>
      {undo.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, undo.error)}</span>}
    </div>
  );
}
