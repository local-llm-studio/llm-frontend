import { useTranslation } from "react-i18next";
import { errorText } from "@/api/client";
import type { Message } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { ErrorBanner } from "./ErrorBanner";

interface Props {
  message: Message;
  providerUrl?: string;
  busy: boolean; // another reply is streaming
  thinking?: boolean; // the model is reasoning before it answers
  onStop: () => void;
  onRetry: (messageId: string) => void;
  onChooseModel: () => void;
}

// Plain text for now; Markdown and code blocks arrive in Phase 1 step 4.
export function MessageItem({ message: m, providerUrl, busy, thinking, onStop, onRetry, onChooseModel }: Props) {
  const { t, i18n } = useTranslation();
  if (m.role === "user") {
    return (
      <div className="max-w-[760px] self-end rounded-[10px_10px_2px_10px] bg-me px-[13px] py-[9px] whitespace-pre-wrap wrap-anywhere">
        {m.content}
      </div>
    );
  }

  const streaming = m.status === "streaming";
  const params = { provider: m.provider ?? "", model: m.model ?? "", url: providerUrl ?? "" };
  const retry = (
    <Button size="sm" onClick={() => onRetry(m.id)} disabled={busy}>
      {t("common.retry")}
    </Button>
  );

  return (
    <div
      className="max-w-[760px] rounded-[10px_10px_10px_2px] border border-line bg-panel px-3.5 py-3"
      aria-live={streaming ? "polite" : undefined}
      aria-busy={streaming || undefined}
    >
      {m.content && <div className="whitespace-pre-wrap wrap-anywhere">{m.content}</div>}
      {streaming && (
        <span aria-hidden className="text-acc motion-safe:animate-pulse">
          ▮
        </span>
      )}

      {m.status === "error" && m.error_code && (
        <ErrorBanner
          actions={
            m.error_code === "MODEL_NOT_FOUND" ? (
              <Button size="sm" onClick={onChooseModel}>
                {t("message.chooseModel")}
              </Button>
            ) : (
              retry
            )
          }
        >
          {errorText(t, m.error_code, params)}
        </ErrorBanner>
      )}
      {m.status === "interrupted" && (
        <ErrorBanner tone="info" actions={retry}>
          {t("message.interrupted")}
        </ErrorBanner>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-mute">
        {streaming ? (
          <>
            <Pill tone="warn">{t(thinking && !m.content ? "message.thinking" : "message.streaming")}</Pill>
            <Button size="sm" onClick={onStop}>
              {t("message.stop")}
            </Button>
          </>
        ) : (
          <>
            {m.provider && <span>{t(`providers.${m.provider}`)}</span>}
            {m.model && <span className="wrap-anywhere">{m.model}</span>}
            {m.duration_ms != null && (
              <span>{t("message.seconds", { value: formatNumber(m.duration_ms / 1000, i18n.language) })}</span>
            )}
            {m.tokens_per_sec != null && (
              <span>{t("message.tokensPerSec", { value: formatNumber(m.tokens_per_sec, i18n.language) })}</span>
            )}
            {m.status === "stopped" && <Pill>{t("message.stopped")}</Pill>}
          </>
        )}
      </div>
    </div>
  );
}
