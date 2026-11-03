// A project's Tasks tab (threat model T-20c): give the Agent a goal in the project's folder (or a
// folder inside it) and follow its plan, steps and report. The project's folder is the task's
// only folder; the folders in Agent settings are not used. A project without a folder says where
// to link one.
import { Bot, CheckCircle2, Circle, CircleDot, FileCog, FileText, FolderOpen, ListChecks, ShieldCheck, Undo2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAgent, useAgentCalls, useBench } from "@/api/agent";
import { useModels } from "@/api/chats";
import { errorMessage, errorText } from "@/api/client";
import type { ChatFolder } from "@/api/folders";
import { type AgentTaskInfo, type NewTask, useCreateTask, useTask, useTaskAction, useTasks } from "@/api/tasks";
import { ToolCallCard } from "@/components/agent/ToolCallCard";
import { Markdown } from "@/components/chat/Markdown";
import { isReady } from "@/components/settings/BenchCard";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Pager, usePage } from "@/components/ui/Pager";
import { formatDateTime } from "@/lib/format";
import { useStream } from "@/stores/stream";
import { useUi } from "@/stores/ui";

const TONE: Record<AgentTaskInfo["status"], "ok" | "warn" | "default"> = {
  running: "warn",
  paused: "warn",
  done: "ok",
  failed: "default",
  stopped: "default",
};

export function ProjectTasks({ folder }: { folder: ChatFolder }) {
  const { t } = useTranslation();
  const agent = useAgent().data;
  const tasks = useTasks(folder.id);
  const list = tasks.data ?? [];
  const [selected, setSelected] = useState<string | null>(null);
  const current = selected ?? list[0]?.id ?? null;
  const page = usePage(list);

  if (agent?.settings && !agent.settings.enabled)
    return (
      <div className="grid min-w-0 flex-1 place-content-center p-6">
        <Card className="grid max-w-md gap-2">
          <CardTitle className="mb-0">{t("projectTabs.tasks")}</CardTitle>
          <p className="text-[12.5px] text-mute wrap-anywhere">{t("tasks.agentOff")}</p>
          <Button className="justify-self-start" onClick={() => useUi.getState().openSettings("agent")}>
            {t("tasks.openAgentSettings")}
          </Button>
        </Card>
      </div>
    );

  return (
    <div className="grid min-h-0 min-w-0 flex-1 content-start bg-panel max-lg:overflow-auto lg:grid-cols-[400px_minmax(0,1fr)] lg:content-stretch">
      {/* on the left: a new task, and the project's tasks */}
      <aside className="grid content-start gap-4 border-line bg-panel-2 p-4 max-lg:border-b lg:min-h-0 lg:overflow-auto lg:border-r">
        {folder.root_path ? (
          <NewTaskForm folder={folder} onCreated={setSelected} />
        ) : (
          <Card className="grid gap-2">
            <p className="text-[12.5px] text-warn wrap-anywhere">{t("tasks.noProjectFolder")}</p>
            <Button className="justify-self-start" onClick={() => useUi.getState().setProjectTab("settings")}>
              {t("tasks.openProjectSettings")}
            </Button>
          </Card>
        )}
        <Card className="grid gap-1.5">
          <CardTitle>{t("tasks.list")}</CardTitle>
          {tasks.isSuccess && list.length === 0 && <p className="text-[12.5px] text-mute">{t("tasks.none")}</p>}
          {tasks.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, tasks.error)}</p>}
          <ul className="grid gap-1">
            {page.items.map((task) => (
              <li key={task.id}>
                <button
                  type="button"
                  aria-current={task.id === current ? "true" : undefined}
                  onClick={() => setSelected(task.id)}
                  className="grid w-full gap-0.5 rounded-md px-2 py-1.5 text-left hover:bg-acc-soft/60 aria-[current]:bg-acc-soft"
                >
                  <span className="truncate">{task.goal}</span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs text-mute">
                    <Pill tone={TONE[task.status]}>{t(`tasks.status.${task.status}`)}</Pill>
                    {t("tasks.stepsOf", { steps: task.steps, max: task.max_steps })}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pager {...page.pager} />
        </Card>
      </aside>
      {/* on the right: the open task, or how a task works */}
      <div className="min-w-0 p-6 max-sm:p-4 lg:min-h-0 lg:overflow-auto">{current ? <TaskDetail id={current} /> : <TaskGuide />}</div>
    </div>
  );
}

// what a task does, step by step (shown until there is a task to open)
const GUIDE = [
  { key: "plan", icon: ListChecks },
  { key: "work", icon: FileCog },
  { key: "ask", icon: ShieldCheck },
  { key: "report", icon: FileText },
  { key: "undo", icon: Undo2 },
] as const;

function TaskGuide() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto grid max-w-3xl content-start gap-5 py-6">
      <div className="grid justify-items-center gap-2 text-center">
        <span aria-hidden className="grid size-14 place-items-center rounded-2xl bg-acc-soft text-acc">
          <Bot className="size-7" />
        </span>
        <h3 className="text-lg font-semibold">{t("tasks.how.title")}</h3>
        <p className="max-w-xl text-[13px] text-mute wrap-anywhere">{t("tasks.intro")}</p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {GUIDE.map((g, i) => (
          <li key={g.key} className="flex gap-3 rounded-xl border border-line bg-panel-2 p-4">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-acc-soft text-acc">
              <g.icon className="size-4.5" />
            </span>
            <span className="grid min-w-0 content-start gap-0.5">
              <span className="text-[13.5px] font-semibold">
                {i + 1}. {t(`tasks.how.${g.key}`)}
              </span>
              <span className="text-[12.5px] text-mute wrap-anywhere">{t(`tasks.how.${g.key}Text`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function NewTaskForm({ folder, onCreated }: { folder: ChatFolder; onCreated: (id: string) => void }) {
  const { t } = useTranslation();
  const create = useCreateTask(folder.id);
  const bench = useBench().data;
  // the project's own model, when it has one from LM Studio or Ollama
  const own = folder.defaults?.provider === "ollama" || folder.defaults?.provider === "lmstudio" ? folder.defaults : null;
  const [form, setForm] = useState<NewTask>({
    goal: "",
    subfolder: "",
    provider: (own?.provider as NewTask["provider"]) ?? "lmstudio",
    model: own?.model ?? "",
    allow_edits: false,
    force: false,
  });
  const models = useModels(form.provider);
  // the model's latest finished readiness test
  const latest = bench?.runs?.find((r) => r.provider === form.provider && r.model === form.model && r.status === "finished");
  const ready = !!latest && isReady(latest, bench?.ready_ratio ?? 0.8);
  const field = "grid min-w-0 gap-1 text-[12.5px]";

  return (
    <Card className="grid gap-2">
      <CardTitle>{t("tasks.new")}</CardTitle>
      <label className={field}>
        {t("tasks.goal")}
        <Textarea
          className="min-h-[80px]"
          placeholder={t("tasks.goalPlaceholder")}
          value={form.goal}
          onChange={(e) => setForm({ ...form, goal: e.target.value })}
        />
      </label>
      <div className="grid min-w-0 gap-1 text-[12.5px]">
        {t("project.folder")}
        <span className="flex min-w-0 items-center gap-1.5 rounded-md border border-line bg-panel-2 px-2.5 py-1.5 text-mute">
          <FolderOpen aria-hidden className="size-4 shrink-0" />
          <span className="min-w-0 truncate font-mono" title={folder.root_path ?? ""}>
            {folder.root_path}
          </span>
        </span>
      </div>
      <label className={field}>
        {t("tasks.subfolder")}
        <Input value={form.subfolder} placeholder={t("tasks.subfolderPlaceholder")} onChange={(e) => setForm({ ...form, subfolder: e.target.value })} />
      </label>
      <div className="grid gap-2 min-[500px]:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <label className={field}>
          {t("bench.provider")}
          <Select
            className="w-full min-w-0"
            value={form.provider}
            onChange={(e) => setForm({ ...form, provider: e.target.value as NewTask["provider"], model: "" })}
          >
            <option value="lmstudio">{t("providers.lmstudio")}</option>
            <option value="ollama">{t("providers.ollama")}</option>
          </Select>
        </label>
        <label className={field}>
          {t("bench.model")}
          <Select className="w-full min-w-0" value={form.model} onChange={(e) => setForm({ ...form, model: e.target.value })}>
            <option value="">{t("bench.pickModel")}</option>
            {/* the project's model, also before the list has loaded */}
            {form.model && !(models.data ?? []).some((m) => m.name === form.model) && <option value={form.model}>{form.model}</option>}
            {(models.data ?? []).map((m) => (
              <option key={m.name} value={m.name}>
                {m.name}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {form.model && (
        <p className={`text-[12.5px] wrap-anywhere ${ready ? "text-ok" : "text-warn"}`}>
          {latest
            ? t(ready ? "tasks.readyScore" : "tasks.notReadyScore", { passed: latest.passed, total: latest.total })
            : t("tasks.notTested")}
        </p>
      )}
      <label className="flex items-start gap-1.5 text-[12.5px]">
        <input type="checkbox" className="mt-0.5" checked={form.allow_edits} onChange={(e) => setForm({ ...form, allow_edits: e.target.checked })} />
        <span className="wrap-anywhere">{t("tasks.allowEdits")}</span>
      </label>
      {form.model && !ready && (
        <label className="flex items-start gap-1.5 text-[12.5px]">
          <input type="checkbox" className="mt-0.5" checked={form.force} onChange={(e) => setForm({ ...form, force: e.target.checked })} />
          <span className="wrap-anywhere">{t("tasks.tryAnyway")}</span>
        </label>
      )}
      <Button
        variant="primary"
        className="justify-self-start"
        disabled={!form.goal.trim() || !form.model || create.isPending || (!ready && !form.force)}
        onClick={() => create.mutate({ ...form, subfolder: form.subfolder.trim() }, { onSuccess: (task) => onCreated(task.id) })}
      >
        {t("tasks.start")}
      </Button>
      {create.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, create.error)}</p>}
    </Card>
  );
}

function TaskDetail({ id }: { id: string }) {
  const { t, i18n } = useTranslation();
  const task = useTask(id).data;
  const action = useTaskAction();
  // never an unfiltered list (other chats' calls) while the task is still loading
  const calls = useAgentCalls({ chat_id: task?.chat_id ?? "-" }, 200);
  const [undoResult, setUndoResult] = useState<string | null>(null);
  // new steps appear as the task runs: refresh the list when its step count or status changes
  const qc = useQueryClient();
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: ["agent-calls"] });
  }, [qc, task?.steps, task?.status, task?.pending.length]);

  // a running task waits for approvals here (no chat stream): show them in the approval dialog,
  // each once (an answered one may still be listed until the next refresh)
  const shown = useRef(new Set<string>());
  useEffect(() => {
    const fresh = (task?.pending ?? []).filter((p) => !shown.current.has(p.id));
    if (!fresh.length) return;
    fresh.forEach((p) => shown.current.add(p.id));
    useStream.setState((s) => ({ pending: [...s.pending, ...fresh] }));
  }, [task?.pending]);

  if (!task) return null;
  const doneCount = task.plan.filter((p) => p.status === "done").length;
  const run = (a: "resume" | "stop" | "undo-all" | "delete") =>
    action.mutate(
      { id, action: a },
      {
        onSuccess: (r) => {
          if (a === "undo-all") {
            const res = r as { undone: number; error: { code: string; params: Record<string, unknown> } | null };
            setUndoResult(
              res.error
                ? `${t("tasks.undoneSome", { count: res.undone })} ${errorText(t, res.error.code, res.error.params)}`
                : t("tasks.undoneAll", { count: res.undone }),
            );
          }
        },
      },
    );

  return (
    <Card className="grid min-w-0 content-start gap-3" aria-label={task.goal}>
      <div className="grid gap-1">
        <CardTitle className="mb-0 wrap-anywhere">{task.goal}</CardTitle>
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-mute">
          <Pill tone={TONE[task.status]}>{t(`tasks.status.${task.status}`)}</Pill>
          <span className="wrap-anywhere">{task.folder}</span>
          <span className="wrap-anywhere">{task.model}</span>
          <span>{t("tasks.stepsOf", { steps: task.steps, max: task.max_steps })}</span>
          {task.started_at && <span>{formatDateTime(task.started_at, i18n.language)}</span>}
          {task.allow_edits && <Pill>{t("tasks.editsAllowed")}</Pill>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {task.status === "running" ? (
          <Button onClick={() => run("stop")} disabled={action.isPending}>
            {t("tasks.stop")}
          </Button>
        ) : (
          <>
            {task.status !== "done" && (
              <Button variant="primary" onClick={() => run("resume")} disabled={action.isPending}>
                {t("tasks.resume")}
              </Button>
            )}
            <Button onClick={() => run("undo-all")} disabled={action.isPending} title={t("tasks.undoAllHint")}>
              {t("tasks.undoAll")}
            </Button>
            <Button variant="danger" onClick={() => run("delete")} disabled={action.isPending} title={t("tasks.deleteHint")}>
              {t("tasks.delete")}
            </Button>
          </>
        )}
      </div>
      {undoResult && <p className="text-[12.5px] wrap-anywhere">{undoResult}</p>}
      {action.isError && <p className="text-[12.5px] text-rec wrap-anywhere">{errorMessage(t, action.error)}</p>}
      {task.error && <p className="text-[12.5px] text-warn wrap-anywhere">{errorText(t, task.error.code, task.error.params)}</p>}

      <section aria-label={t("tasks.plan")} className="grid gap-1">
        <h3 className="text-sm font-semibold">
          {t("tasks.plan")} {task.plan.length > 0 && <span className="font-normal text-mute">{t("tasks.planDone", { done: doneCount, total: task.plan.length })}</span>}
        </h3>
        {task.plan.length === 0 ? (
          <p className="text-[12.5px] text-mute">{t("tasks.noPlan")}</p>
        ) : (
          <ul className="grid gap-0.5 text-[13px]">
            {task.plan.map((p, i) => (
              <li key={i} className="flex items-start gap-1.5">
                {p.status === "done" ? (
                  <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
                ) : p.status === "doing" ? (
                  <CircleDot aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
                ) : (
                  <Circle aria-hidden className="mt-0.5 size-4 shrink-0 text-mute" />
                )}
                <span className={`wrap-anywhere ${p.status === "done" ? "text-mute line-through" : ""}`}>
                  <span className="sr-only">{t(`tasks.planStatus.${p.status}`)}: </span>
                  {p.text}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {task.report && (
        <section aria-label={t("tasks.report")} className="grid gap-1">
          <h3 className="text-sm font-semibold">{t("tasks.report")}</h3>
          <div className="wrap-anywhere">
            <Markdown text={task.report} />
          </div>
        </section>
      )}

      <section aria-label={t("tasks.steps")} className="grid gap-1.5">
        <h3 className="text-sm font-semibold">{t("tasks.steps")}</h3>
        {(calls.data?.items ?? []).length === 0 && <p className="text-[12.5px] text-mute">{t("tasks.noSteps")}</p>}
        {[...(calls.data?.items ?? [])].reverse().map((c) => (
          <ToolCallCard key={c.id} call={c} />
        ))}
      </section>
    </Card>
  );
}
