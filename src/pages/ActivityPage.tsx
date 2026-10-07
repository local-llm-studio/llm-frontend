import { useState } from "react";
import { useTranslation } from "react-i18next";
import { type CallFilters, exportCalls, type Tier, type ToolCallStatus, useAgent, useAgentCalls, useClearCalls } from "@/api/agent";
import { errorMessage } from "@/api/client";
import { saveFile } from "@/api/io";
import { toolName } from "@/components/agent/parts";
import { ToolCallCard } from "@/components/agent/ToolCallCard";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";

const STATUSES: ToolCallStatus[] = ["pending", "approved", "denied", "expired", "running", "done", "failed", "cancelled"];
const TIERS: Tier[] = ["T0", "T1", "T2", "T3"];
const LIMIT = 100;

/** Audit log of every tool call the model proposed: what it asked, who decided, what happened. */
export function ActivityPage() {
  const { t, i18n } = useTranslation();
  const [filters, setFilters] = useState<CallFilters>({});
  const [confirmClear, setConfirmClear] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const calls = useAgentCalls(filters, LIMIT);
  const tools = useAgent().data?.tools ?? [];
  const clear = useClearCalls();
  const set = (k: keyof CallFilters, v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const items = calls.data?.items ?? [];

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("activity.title")}</h2>
        <Button
          disabled={!items.length}
          onClick={() => {
            setExportError(null);
            void exportCalls(filters).then(saveFile, (e) => setExportError(errorMessage(t, e)));
          }}
        >
          {t("activity.export")}
        </Button>
        {confirmClear ? (
          <span className="flex items-center gap-2 text-[12.5px]">
            {t("activity.clearConfirm")}
            <Button
              variant="danger"
              onClick={() => clear.mutate(undefined, { onSettled: () => setConfirmClear(false) })}
              disabled={clear.isPending}
            >
              {t("activity.clearYes")}
            </Button>
            <Button onClick={() => setConfirmClear(false)}>{t("common.cancel")}</Button>
          </span>
        ) : (
          <Button variant="danger" disabled={!items.length} onClick={() => setConfirmClear(true)}>
            {t("activity.clear")}
          </Button>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] gap-3">
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("activity.intro")}</p>
          <Card className="flex flex-wrap items-end gap-3 text-[12.5px]">
            <label className="grid gap-1">
              {t("activity.tool")}
              <Select value={filters.tool ?? ""} onChange={(e) => set("tool", e.target.value)}>
                <option value="">{t("activity.all")}</option>
                {tools.map((tl) => (
                  <option key={tl.name} value={tl.name}>
                    {toolName(t, tl.name)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-1">
              {t("activity.status")}
              <Select value={filters.status ?? ""} onChange={(e) => set("status", e.target.value)}>
                <option value="">{t("activity.all")}</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {t(`agent.status.${s}`)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-1">
              {t("activity.tier")}
              <Select value={filters.tier ?? ""} onChange={(e) => set("tier", e.target.value)}>
                <option value="">{t("activity.all")}</option>
                {TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {tier} · {t(`agent.tier.${tier}`)}
                  </option>
                ))}
              </Select>
            </label>
            <label className="grid gap-1">
              {t("activity.from")}
              <Input type="date" value={filters.date_from ?? ""} onChange={(e) => set("date_from", e.target.value)} />
            </label>
            <label className="grid gap-1">
              {t("activity.to")}
              <Input
                type="date"
                value={filters.date_to?.slice(0, 10) ?? ""}
                onChange={(e) => set("date_to", e.target.value ? `${e.target.value}T23:59:59` : "")}
              />
            </label>
          </Card>

          {calls.isError && <p className="text-rec">{errorMessage(t, calls.error)}</p>}
          {exportError && <p className="text-rec">{exportError}</p>}
          {clear.isError && <p className="text-rec">{errorMessage(t, clear.error)}</p>}
          {calls.isSuccess && items.length === 0 && <p className="text-mute">{t("activity.empty")}</p>}
          {calls.data && calls.data.total > items.length && (
            <p className="text-[12.5px] text-mute">{t("activity.showing", { shown: items.length, total: calls.data.total })}</p>
          )}
          <ul className="grid gap-2">
            {items.map((c) => (
              <li key={c.id}>
                <ToolCallCard
                  call={c}
                  header={
                    <span className="ml-auto flex min-w-0 gap-2 text-xs text-mute">
                      <span className="truncate">{c.chat_title || t("chat.untitled")}</span>
                      <span>{formatDateTime(c.created_at, i18n.language)}</span>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
