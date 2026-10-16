import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useModels } from "@/api/chats";
import { api, errorMessage, errorText } from "@/api/client";
import type { ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { useUi } from "@/stores/ui";

/** Phase 12 item 98: a prompt run hourly, daily or weekly into its own chat. */
export interface ScheduleInfo {
  id: string;
  title: string;
  prompt: string;
  every: "hourly" | "daily" | "weekly";
  at_time: string;
  weekday: number;
  provider: ProviderName;
  model: string;
  use_web: boolean;
  enabled: boolean;
  chat_id: string | null;
  last_run: string | null;
  last_error: string | null;
}

type Draft = Omit<ScheduleInfo, "id" | "chat_id" | "last_run" | "last_error"> & { id?: string };

const EMPTY: Draft = { title: "", prompt: "", every: "daily", at_time: "08:00", weekday: 0, provider: "lmstudio", model: "", use_web: true, enabled: true };

/** Scheduled prompts, on the Customize page (`bare`: no card title). */
export function SchedulesCard({ bare = false }: { bare?: boolean }) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["schedules"], queryFn: () => api<ScheduleInfo[]>("/api/schedules") });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["schedules"] });
  const save = useMutation({
    mutationFn: ({ id, ...body }: Draft) =>
      api<ScheduleInfo>(id ? `/api/schedules/${id}` : "/api/schedules", { method: id ? "PUT" : "POST", body: JSON.stringify(body) }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: string) => api(`/api/schedules/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const run = useMutation({
    mutationFn: (id: string) => api<ScheduleInfo>(`/api/schedules/${id}/run`, { method: "POST" }),
    onSuccess: refresh,
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const models = useModels(draft?.provider ?? null);
  const openChat = (id: string) => {
    useUi.getState().setPage("chat");
    useUi.getState().selectChat(id);
  };
  const weekdays = [0, 1, 2, 3, 4, 5, 6].map((d) => new Date(2026, 9, 12 + d).toLocaleDateString(i18n.language, { weekday: "long" }));
  const when = (s: Draft) =>
    s.every === "hourly" ? t("schedules.hourly") : s.every === "daily" ? t("schedules.dailyAt", { time: s.at_time }) : t("schedules.weeklyAt", { day: weekdays[s.weekday], time: s.at_time });

  return (
    <Card className="grid gap-2 text-[12.5px]">
      {!bare && <CardTitle>{t("schedules.title")}</CardTitle>}
      <p className="text-mute wrap-anywhere">{t("schedules.intro")}</p>
      <ul className="grid gap-1.5">
        {(list.data ?? []).map((s) => (
          <li key={s.id} className="grid gap-1 rounded-md border border-line px-2.5 py-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{s.title}</span>
              <span className="text-mute">{when(s)}</span>
              {!s.enabled && <span className="text-warn">{t("schedules.off")}</span>}
            </div>
            <div className="text-mute wrap-anywhere">
              {s.last_run ? t("schedules.lastRun", { when: formatDateTime(s.last_run, i18n.language) }) : t("schedules.neverRun")}
              {s.last_error && <span className="text-rec"> · {errorText(t, s.last_error)}</span>}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Button size="sm" disabled={run.isPending} onClick={() => run.mutate(s.id)}>
                {t("schedules.runNow")}
              </Button>
              {s.chat_id && (
                <Button size="sm" onClick={() => openChat(s.chat_id as string)}>
                  {t("schedules.openChat")}
                </Button>
              )}
              <Button size="sm" onClick={() => setDraft(s)}>
                {t("prompts.edit")}
              </Button>
              <Button size="sm" variant="danger" onClick={() => remove.mutate(s.id)}>
                {t("agent.remove")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {draft ? (
        <form
          className="grid gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate(draft, { onSuccess: () => setDraft(null) });
          }}
        >
          <Input aria-label={t("prompts.name")} placeholder={t("schedules.namePlaceholder")} maxLength={80} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          <Textarea aria-label={t("prompts.text")} placeholder={t("schedules.promptPlaceholder")} rows={3} maxLength={8000} value={draft.prompt} onChange={(e) => setDraft({ ...draft, prompt: e.target.value })} />
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label={t("schedules.every")} value={draft.every} onChange={(e) => setDraft({ ...draft, every: e.target.value as Draft["every"] })}>
              <option value="hourly">{t("schedules.hourly")}</option>
              <option value="daily">{t("schedules.daily")}</option>
              <option value="weekly">{t("schedules.weekly")}</option>
            </Select>
            {draft.every === "weekly" && (
              <Select aria-label={t("schedules.day")} value={draft.weekday} onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })}>
                {weekdays.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </Select>
            )}
            {draft.every !== "hourly" && (
              <Input type="time" aria-label={t("schedules.time")} className="w-28" value={draft.at_time} onChange={(e) => setDraft({ ...draft, at_time: e.target.value })} />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select aria-label={t("bench.provider")} value={draft.provider} onChange={(e) => setDraft({ ...draft, provider: e.target.value as ProviderName, model: "" })}>
              <option value="lmstudio">{t("providers.lmstudio")}</option>
              <option value="ollama">{t("providers.ollama")}</option>
            </Select>
            <Select aria-label={t("bench.model")} className="min-w-48 flex-1" value={draft.model} onChange={(e) => setDraft({ ...draft, model: e.target.value })}>
              <option value="">{t("bench.pickModel")}</option>
              {[...new Set([...(models.data ?? []).map((m) => m.name), ...(draft.model ? [draft.model] : [])])].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.use_web} onChange={(e) => setDraft({ ...draft, use_web: e.target.checked })} />
            {t("web.useInChat")}
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.enabled} onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })} />
            {t("schedules.enabled")}
          </label>
          <div className="flex gap-2">
            <Button type="submit" variant="primary" disabled={!draft.title.trim() || !draft.prompt.trim() || !draft.model || save.isPending}>
              {t("common.save")}
            </Button>
            <Button type="button" onClick={() => setDraft(null)}>
              {t("common.cancel")}
            </Button>
          </div>
          {save.isError && <p role="alert" className="text-rec">{errorMessage(t, save.error)}</p>}
        </form>
      ) : (
        <div>
          <Button onClick={() => setDraft({ ...EMPTY })}>{t("schedules.add")}</Button>
        </div>
      )}
    </Card>
  );
}
