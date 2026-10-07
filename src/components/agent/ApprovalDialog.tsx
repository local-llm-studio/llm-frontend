import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { approveCall, denyCall, type PendingCall } from "@/api/agent";
import { ApiError, errorMessage } from "@/api/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useStream } from "@/stores/stream";
import { ArgsBlock, PreviewList, TierPill, toolName } from "./parts";

/** Seconds left until the approval expires (0 when it has). */
function useSecondsLeft(expiresAt: string | null): number | null {
  const end = expiresAt ? Date.parse(expiresAt.endsWith("Z") || expiresAt.includes("+") ? expiresAt : `${expiresAt}Z`) : NaN;
  const calc = () => (Number.isNaN(end) ? null : Math.max(0, Math.round((end - Date.now()) / 1000)));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    if (Number.isNaN(end)) return;
    const timer = setInterval(() => setLeft(Math.max(0, Math.round((end - Date.now()) / 1000))), 1000);
    return () => clearInterval(timer);
  }, [end]);
  return left;
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Confirmation for a tool call the backend is holding. Shows what the backend will execute (not
 * the model's description). Deny has the focus; Enter never approves; Esc or closing denies.
 */
export function ApprovalDialog() {
  const call = useStream((s) => s.pending[0]);
  if (!call) return null;
  return <Approval key={call.id} call={call} />;
}

function Approval({ call }: { call: PendingCall }) {
  const { t } = useTranslation();
  const dismiss = useStream((s) => s.dismissPending);
  const denyRef = useRef<HTMLButtonElement>(null);
  const [remember, setRemember] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const left = useSecondsLeft(call.expires_at);
  const expired = left === 0;
  const folder = typeof call.preview?.folder === "string" ? call.preview.folder : "";

  const decide = async (approve: boolean) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      if (approve) await approveCall(call.id, call.args_hash ?? "", remember);
      else await denyCall(call.id);
      dismiss(call.id);
    } catch (e) {
      // Already decided, expired or cancelled on the server: nothing left to answer.
      if (e instanceof ApiError && ["APPROVAL_NOT_FOUND", "APPROVAL_EXPIRED"].includes(e.code)) dismiss(call.id);
      else setError(errorMessage(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && void decide(false)}>
      <DialogContent
        title={t("agent.confirmTitle", { tool: toolName(t, call.tool) })}
        description={t("agent.confirmBody")}
        className="w-[min(600px,94vw)]"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          denyRef.current?.focus();
        }}
        onPointerDownOutside={(e) => e.preventDefault()}
        footer={
          <>
            {left !== null && (
              <span className="mr-auto self-center text-xs text-mute" aria-live="off">
                {expired ? t("agent.expired") : t("agent.expiresIn", { time: mmss(left) })}
              </span>
            )}
            <Button ref={denyRef} onClick={() => void decide(false)} disabled={busy}>
              {t("agent.deny")}
            </Button>
            <Button
              variant="primary"
              disabled={busy || expired}
              // Enter must never approve, even when this button has the focus.
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              onClick={() => void decide(true)}
            >
              {t("agent.allow")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 px-[18px] py-3.5 text-[13px]">
          <div className="flex flex-wrap items-center gap-2">
            <TierPill tier={call.tier} long />
            <code className="text-xs text-mute">{call.tool}</code>
          </div>
          <p className="text-mute">{t(`agent.tierHint.${call.tier}`)}</p>
          {call.tainted && (
            <p role="note" className="rounded-md border border-warn px-2.5 py-1.5 text-warn">
              {t("agent.taintedWarning")}
            </p>
          )}
          {call.source === "voice" && (
            <p role="note" className="rounded-md border border-warn px-2.5 py-1.5 text-warn">
              {t("agent.voiceWarning")}
            </p>
          )}
          <div>
            <div className="mb-1 font-semibold">{t("agent.willDo")}</div>
            <PreviewList preview={call.preview} />
          </div>
          <ArgsBlock call={call} />
          {call.can_remember && (
            <label className="flex items-start gap-2">
              <input type="checkbox" className="mt-0.5" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
              <span>
                {call.tier === "T2"
                  ? t("agent.rememberFolder", { folder })
                  : t("agent.rememberTool", { tool: toolName(t, call.tool) })}
              </span>
            </label>
          )}
          {error && (
            <p role="alert" className="text-rec wrap-anywhere">
              {error}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
