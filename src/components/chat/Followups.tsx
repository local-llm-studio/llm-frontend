// Suggested next questions under the last answer (Phase 12 item 93). Asked for once the answer
// is finished; a click sends the question like a typed one.
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { api } from "@/api/client";
import { useSettings } from "@/api/settings";
import type { Message } from "@/api/types";

export function Followups({ message, disabled, onAsk }: { message: Message; disabled: boolean; onAsk: (q: string) => void }) {
  const { t } = useTranslation();
  const on = useSettings().data?.values["chat.followups"] !== false;
  const wanted = on && message.role === "assistant" && message.status === "complete" && !!message.content;
  const q = useQuery({
    queryKey: ["followups", message.id],
    queryFn: () => api<{ followups: string[] }>(`/api/messages/${message.id}/followups`, { method: "POST" }),
    enabled: wanted && message.followups == null,
    staleTime: Infinity,
    retry: false,
  });
  const items = message.followups ?? q.data?.followups ?? [];
  if (!wanted || !items.length) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label={t("chat.followups")}>
      {items.map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => onAsk(s)}
          className="rounded-full border border-line px-3 py-1 text-left text-[12.5px] hover:border-acc hover:bg-acc-soft disabled:opacity-50 wrap-anywhere"
        >
          {s}
        </button>
      ))}
    </div>
  );
}
