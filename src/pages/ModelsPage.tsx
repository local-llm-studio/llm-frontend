import { Box } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useLoadedModels, useModels, useProviders } from "@/api/chats";
import { errorMessage, errorText } from "@/api/client";
import { type PullJob, useDeleteModel, usePulls, useRemovePull, useStartPull, useUnloadModel } from "@/api/models";
import { useSystem } from "@/api/system";
import type { Capabilities, ModelInfo, ProviderName } from "@/api/types";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { CatalogCard } from "@/components/models/CatalogCard";
import { Button } from "@/components/ui/button";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { formatGB } from "@/lib/format";
import { useQueryClient } from "@tanstack/react-query";
import { Pager, usePage } from "@/components/ui/Pager";

/** Warn before downloading when the model folder's drive has less than this free. */
export const LOW_DISK_BYTES = 10 * 1024 ** 3;

const EXAMPLES: Record<ProviderName, string> = { ollama: "llama3.2:3b", lmstudio: "google/gemma-4-e2b" };

/** Installed models per provider: download, delete and unload, as far as the provider allows. */
export function ModelsPage() {
  const { t } = useTranslation();
  const providers = useProviders();
  const [name, setName] = useState<ProviderName>("ollama");
  const provider = providers.data?.find((p) => p.name === name);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("models.title")}</h2>
        {/* each model app as a tab; the dot says whether it is running */}
        <div role="tablist" aria-label={t("panel.provider")} className="flex gap-1 rounded-xl border border-line bg-panel-2 p-1">
          {(providers.data ?? []).map((p) => (
            <button
              key={p.name}
              type="button"
              role="tab"
              aria-selected={name === p.name}
              className={cn(
                "flex items-center gap-2 rounded-lg px-3 py-1 text-[13px]",
                name === p.name ? "bg-panel font-semibold text-ink shadow-card" : "text-mute hover:text-ink",
              )}
              title={t(p.reachable ? "models.running" : "models.notRunning")}
              onClick={() => setName(p.name)}
            >
              <span aria-hidden className={cn("size-2 rounded-full", p.reachable ? "bg-ok" : "bg-rec")} />
              {t(`providers.${p.name}`)}
            </button>
          ))}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        <div className="mx-auto grid max-w-[1100px] grid-cols-[minmax(0,1fr)] content-start gap-4">
          {provider && !provider.reachable && (
            <ErrorBanner>{errorText(t, "PROVIDER_UNREACHABLE", { provider: name, url: provider.base_url })}</ErrorBanner>
          )}
          {/* what is installed first (used most); downloads only while the provider runs */}
          <InstalledCard provider={name} caps={provider?.capabilities} />
          {provider?.reachable && provider.capabilities.can_pull && (
            <>
              <CatalogCard provider={name} />
              <DownloadCard provider={name} caps={provider.capabilities} />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

function DownloadCard({ provider, caps }: { provider: ProviderName; caps: Capabilities }) {
  const { t, i18n } = useTranslation();
  const [model, setModel] = useState("");
  const start = useStartPull();
  const pulls = usePulls();
  const disk = useSystem().data?.disks.find((d) => d.label === provider);
  const free = disk?.status === "ok" ? disk.free_bytes : null;
  const jobs = (pulls.data ?? []).filter((j) => j.provider === provider);
  const gb = (b: number) => formatGB(b, i18n.language);

  // Refresh the installed list when a download finishes.
  const qc = useQueryClient();
  const seen = useRef(new Set<string>());
  useEffect(() => {
    for (const j of jobs) {
      if (j.status === "done" && !seen.current.has(j.id)) {
        seen.current.add(j.id);
        void qc.invalidateQueries({ queryKey: ["models", provider] });
      }
    }
  }, [jobs, provider, qc]);

  const submit = () => {
    const m = model.trim();
    if (!m) return;
    start.mutate({ provider, model: m }, { onSuccess: () => setModel("") });
  };

  return (
    <Card className="grid gap-2.5">
      <CardTitle>{t("models.downloads")}</CardTitle>
      <details>
        <summary className="cursor-pointer text-[12.5px] text-mute">{t("models.byName")}</summary>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Input
          className="max-w-md flex-1"
          aria-label={t("models.name")}
          placeholder={t("models.namePlaceholder", { example: EXAMPLES[provider] })}
          value={model}
          onChange={(e) => setModel(e.target.value)}
        />
        <Button type="submit" variant="primary" disabled={!model.trim() || start.isPending}>
          {t("models.downloadButton")}
        </Button>
      </form>
      </details>
      <p className="text-[12.5px] text-mute wrap-anywhere">
        {t(provider === "ollama" ? "models.hintOllama" : "models.hintLmstudio")}
        {disk && ` ${t("models.folder", { path: disk.path })}`}
        {free != null && ` ${t("voice.freeSpace", { free: gb(free) })}`}
      </p>
      {free != null && free < LOW_DISK_BYTES && (
        <ErrorBanner tone="info">{t("models.lowDisk", { free: gb(free) })}</ErrorBanner>
      )}
      {start.isError && <ErrorBanner>{errorMessage(t, start.error)}</ErrorBanner>}
      {jobs.map((j) => (
        <PullRow key={j.id} job={j} free={free} canCancel={caps.can_cancel_pull} />
      ))}
    </Card>
  );
}

function PullRow({ job, free, canCancel }: { job: PullJob; free: number | null; canCancel: boolean }) {
  const { t, i18n } = useTranslation();
  const remove = useRemovePull();
  const gb = (b: number) => formatGB(b, i18n.language);
  const pct = job.total && job.completed != null ? Math.min(100, (job.completed / job.total) * 100) : 0;
  const tooBig = job.status === "running" && free != null && job.total != null && job.total - (job.completed ?? 0) > free;

  return (
    <div className="grid gap-1 rounded-md border border-line p-2.5" role="status">
      <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
        <span className="min-w-0 flex-1 font-semibold wrap-anywhere">{job.model}</span>
        {job.status === "running" && (
          <span className="text-mute">
            {job.total
              ? t("models.progress", { done: gb(job.completed ?? 0), total: gb(job.total) })
              : t("models.starting")}
          </span>
        )}
        {job.status === "done" && <Pill tone="ok">{t("models.done")}</Pill>}
        {job.status === "cancelled" && <Pill>{t("models.cancelled")}</Pill>}
        {job.status === "running" ? (
          canCancel && (
            <Button size="sm" onClick={() => remove.mutate(job.id)}>
              {t("common.cancel")}
            </Button>
          )
        ) : (
          <Button size="sm" variant="ghost" onClick={() => remove.mutate(job.id)}>
            {t("common.dismiss")}
          </Button>
        )}
      </div>
      {job.status === "running" && (
        <div className="h-2 overflow-hidden rounded-full bg-line">
          <i className="block h-full bg-acc transition-[width]" style={{ width: `${pct}%` }} />
        </div>
      )}
      {tooBig && <span className="text-[12.5px] text-warn">{t("models.notEnoughSpace")}</span>}
      {job.status === "running" && !canCancel && (
        <span className="text-[12.5px] text-mute">{t("models.cancelInProvider")}</span>
      )}
      {job.error && (
        <span role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorText(t, job.error.code, job.error.params)}
        </span>
      )}
    </div>
  );
}

function InstalledCard({ provider, caps }: { provider: ProviderName; caps?: Capabilities }) {
  const { t, i18n } = useTranslation();
  const models = useModels(provider);
  const loaded = useLoadedModels(provider, !!caps?.can_list_loaded);
  const loadedNames = new Set(loaded.data ?? []);
  const page = usePage(models.data, provider);

  return (
    <Card className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-2">
        <CardTitle className="mb-0">{t("models.installed")}</CardTitle>
        {models.data && models.data.length > 0 && (
          <span className="text-xs text-mute">
            {t("models.installedSummary", {
              count: models.data.length,
              size: formatGB(models.data.reduce((a, m) => a + (m.size_bytes ?? 0), 0), i18n.language),
            })}
          </span>
        )}
      </div>
      {models.isError && <ErrorBanner>{errorMessage(t, models.error)}</ErrorBanner>}
      {models.isLoading && <p className="text-mute">{t("common.loading")}</p>}
      {models.data && !models.data.length && <p className="text-mute">{t("models.none")}</p>}
      {models.data && models.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full max-[899px]:min-w-[560px] text-left text-[13px]">
            <thead className="text-xs text-mute">
              <tr>
                <th className="py-1.5 pr-3 font-normal">{t("models.name")}</th>
                <th className="py-1.5 pr-3 font-normal">{t("models.size")}</th>
                <th className="py-1.5 pr-3 font-normal">{t("models.memory")}</th>
                <th className="py-1.5 font-normal" aria-label={t("models.actions")} />
              </tr>
            </thead>
            <tbody>
              {page.items.map((m) => (
                <ModelRow key={m.name} provider={provider} m={m} loaded={loadedNames.has(m.name)} caps={caps} />
              ))}
            </tbody>
          </table>
          <Pager {...page.pager} />
        </div>
      )}
    </Card>
  );
}

function ModelRow({ provider, m, loaded, caps }: { provider: ProviderName; m: ModelInfo; loaded: boolean; caps?: Capabilities }) {
  const { t, i18n } = useTranslation();
  const [confirm, setConfirm] = useState(false);
  const del = useDeleteModel();
  const unload = useUnloadModel();
  const error = del.error ?? unload.error;

  return (
    <tr className="border-t border-line align-middle hover:bg-panel-2">
      <td className="py-2.5 pr-3">
        <span className="flex items-center gap-2.5">
          <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-acc-soft text-acc">
            <Box className="size-4" />
          </span>
          <span className="font-mono text-[13px] wrap-anywhere">{m.name}</span>
        </span>
      </td>
      <td className="py-2.5 pr-3 whitespace-nowrap tabular-nums">
        {m.size_bytes != null ? t("models.gb", { value: formatGB(m.size_bytes, i18n.language) }) : "—"}
      </td>
      <td className="py-2.5 pr-3">{loaded ? <Pill tone="ok">{t("models.loaded")}</Pill> : <span className="text-mute">—</span>}</td>
      <td className="py-2.5">
        <div className="flex flex-wrap justify-end gap-1.5">
          {loaded && caps?.can_unload && (
            <Button size="sm" disabled={unload.isPending} onClick={() => unload.mutate({ provider, model: m.name })}>
              {t("models.unload")}
            </Button>
          )}
          {caps?.can_delete &&
            (confirm ? (
              <>
                <Button size="sm" onClick={() => setConfirm(false)}>
                  {t("common.cancel")}
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  disabled={del.isPending}
                  onClick={() => del.mutate({ provider, model: m.name })}
                >
                  {t("models.confirmDelete")}
                </Button>
              </>
            ) : (
              <Button size="sm" variant="danger" onClick={() => setConfirm(true)}>
                {t("models.delete")}
              </Button>
            ))}
        </div>
        {error && (
          <p role="alert" className="mt-1 text-right text-xs text-rec wrap-anywhere">
            {errorMessage(t, error)}
          </p>
        )}
      </td>
    </tr>
  );
}
