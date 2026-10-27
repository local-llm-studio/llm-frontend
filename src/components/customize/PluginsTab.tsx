// Customize › Plugins: bundles of skills and saved prompts. Discover lists the
// ones that come with the app; Import reads a .zip in Claude's plugin layout (skills and commands;
// agents, hooks, MCP servers and scripts are left out and never run).
import { ChevronDown, ChevronRight, Puzzle } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type CatalogPlugin, type Plugin, type PluginImport, previewPlugin, useSkillActions, usePluginCatalog, usePlugins } from "@/api/skills";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { AddButton } from "./SkillsTab";
import { IgnoredFiles, ImportButton, SearchBox, type View, ViewSwitch, matches } from "./shared";
import { Pager, usePage } from "@/components/ui/Pager";

/** Banner colors (white text on all of them, light and dark theme). */
const BANNER: Record<string, string> = {
  green: "bg-[#173d27]",
  blue: "bg-[#0d2a4a]",
  violet: "bg-[#2e1f4d]",
  amber: "bg-[#4a3410]",
  teal: "bg-[#0f3b3b]",
  slate: "bg-[#262b33]",
};

export function PluginsTab() {
  const { t } = useTranslation();
  const [view, setView] = useState<View>("discover");
  const [query, setQuery] = useState("");
  const [viewing, setViewing] = useState<CatalogPlugin | null>(null);
  const [imported, setImported] = useState<{ file: File; preview: PluginImport } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const readFile = (file: File) => {
    setImportError(null);
    previewPlugin(file).then(
      (preview) => setImported({ file, preview }),
      (e) => setImportError(errorMessage(t, e)),
    );
  };

  return (
    <>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("plugins.intro")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitch view={view} onChange={setView} />
        <SearchBox label={t("plugins.search")} value={query} onChange={setQuery} />
        <ImportButton label={t("plugins.import")} accept=".zip" onFile={readFile} />
      </div>
      {importError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {importError}
        </p>
      )}
      {view === "discover" ? (
        <DiscoverPlugins query={query} onView={setViewing} />
      ) : (
        <YourPlugins query={query} onDiscover={() => setView("discover")} />
      )}
      {viewing && <CatalogPluginDialog plugin={viewing} onClose={() => setViewing(null)} />}
      {imported && <ImportDialog file={imported.file} preview={imported.preview} onClose={() => setImported(null)} />}
    </>
  );
}

function DiscoverPlugins({ query, onView }: { query: string; onView: (p: CatalogPlugin) => void }) {
  const { t } = useTranslation();
  const catalog = usePluginCatalog();
  const { addPlugin } = useSkillActions();
  const all = catalog.data ?? [];
  const list = all.filter((p) => matches(`${p.name} ${p.description} ${p.skills.map((s) => s.name).join(" ")}`, query));
  const featured = query ? undefined : all.find((p) => p.featured);
  const add = (p: CatalogPlugin) => addPlugin.mutate(p.slug);

  return (
    <>
      {addPlugin.isError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, addPlugin.error)}
        </p>
      )}
      {featured && (
        <section aria-label={featured.name} className={cn("grid justify-items-start gap-1.5 rounded-xl p-5 text-white", BANNER[featured.color] ?? BANNER.slate)}>
          <span className="text-xs opacity-80">{t("plugins.builtIn")}</span>
          <h3 className="text-2xl font-semibold">{featured.name}</h3>
          <p className="text-[13px] opacity-90 wrap-anywhere">{featured.description}</p>
          {featured.installed ? (
            <span className="mt-1 rounded-md bg-white/15 px-3 py-1 text-[12.5px]">{t("plugins.installed")}</span>
          ) : (
            <button
              type="button"
              disabled={addPlugin.isPending}
              onClick={() => add(featured)}
              className="mt-1 rounded-md bg-white px-3 py-1 text-[12.5px] font-semibold text-black disabled:opacity-60"
            >
              {t("customize.addShort")}
            </button>
          )}
        </section>
      )}
      {catalog.isSuccess && !list.length && <p className="text-[12.5px] text-mute">{t("plugins.noMatch")}</p>}
      <h3 className="font-semibold">{t("plugins.all")}</h3>
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {list.map((p) => (
          <li key={p.slug} className="flex items-start gap-3 rounded-lg border border-line bg-panel p-3">
            <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-md text-white", BANNER[p.color] ?? BANNER.slate)}>
              <Puzzle aria-hidden className="size-5" />
            </span>
            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => onView(p)}>
              <span className="block font-semibold">{p.name}</span>
              <span className="line-clamp-2 block text-[12.5px] text-mute wrap-anywhere">{p.description}</span>
              <span className="block text-xs text-mute">
                {t("plugins.contents", { skills: p.skills.length, prompts: p.prompts.length })}
                {p.requires.length > 0 && ` · ${t("plugins.needs", { names: p.requires.map(connectorName).join(", ") })}`}
              </span>
            </button>
            <AddButton installed={p.installed} name={p.name} busy={addPlugin.isPending} onAdd={() => add(p)} />
          </li>
        ))}
      </ul>
    </>
  );
}

const connectorName = (id: string) => ({ notion: "Notion" })[id] ?? id;

function YourPlugins({ query, onDiscover }: { query: string; onDiscover: () => void }) {
  const { t } = useTranslation();
  const plugins = usePlugins();
  const { togglePlugin, removePlugin } = useSkillActions();
  const [open, setOpen] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Plugin | null>(null);
  const list = (plugins.data ?? []).filter((p) => matches(`${p.name} ${p.description}`, query));
  const failed = togglePlugin.error ?? removePlugin.error;
  const page = usePage(list, query);

  if (plugins.isSuccess && !plugins.data.length) {
    return (
      <div className="grid justify-items-start gap-2 rounded-lg border border-dashed border-line p-4 text-[12.5px]">
        <p className="text-mute wrap-anywhere">{t("plugins.empty")}</p>
        <Button variant="primary" onClick={onDiscover}>
          {t("plugins.browse")}
        </Button>
      </div>
    );
  }
  return (
    <>
      {failed && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, failed)}
        </p>
      )}
      {plugins.isSuccess && !list.length && <p className="text-[12.5px] text-mute">{t("plugins.noMatch")}</p>}
      <ul className="grid gap-2">
        {page.items.map((p) => {
          const expanded = open === p.id;
          return (
            <li key={p.id} className="rounded-lg border border-line bg-panel p-3 text-[12.5px]">
              <div className="flex flex-wrap items-start gap-3">
                <input
                  type="checkbox"
                  className="mt-1"
                  aria-label={t("plugins.use", { name: p.name })}
                  checked={p.enabled}
                  onChange={(e) => togglePlugin.mutate({ id: p.id, enabled: e.target.checked })}
                />
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : p.id)}
                  className="flex min-w-0 flex-1 items-start gap-1 text-left"
                >
                  {expanded ? <ChevronDown aria-hidden className="mt-0.5 size-4 shrink-0" /> : <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0" />}
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold">
                      {p.name}
                      {p.version && <span className="ml-1.5 font-normal text-mute">v{p.version}</span>}
                    </span>
                    <span className="block text-mute wrap-anywhere">{p.description}</span>
                    <span className="block text-xs text-mute">
                      {t("plugins.contents", { skills: p.skills.length, prompts: p.prompts.length })}
                      {p.source === "import" && ` · ${t("plugins.imported")}`}
                    </span>
                  </span>
                </button>
                <Button size="sm" variant="danger" onClick={() => setRemoving(p)}>
                  {t("agent.remove")}
                </Button>
              </div>
              {expanded && (
                <div className="mt-2 grid gap-2 border-t border-line pt-2 sm:grid-cols-2">
                  <div>
                    <h4 className="font-semibold">{t("plugins.skills")}</h4>
                    {p.skills.length ? (
                      <ul className="list-disc pl-5">
                        {p.skills.map((s) => (
                          <li key={s.id} className="wrap-anywhere">
                            <span className="font-mono">/{s.name}</span> <span className="text-mute">{s.description}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-mute">{t("plugins.none")}</p>
                    )}
                  </div>
                  <div>
                    <h4 className="font-semibold">{t("plugins.prompts")}</h4>
                    {p.prompts.length ? (
                      <ul className="list-disc pl-5">
                        {p.prompts.map((x) => (
                          <li key={x.id} className="wrap-anywhere">
                            {x.title}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-mute">{t("plugins.none")}</p>
                    )}
                  </div>
                  {p.requires.length > 0 && (
                    <p className="text-warn sm:col-span-2 wrap-anywhere">{t("plugins.needsHint", { names: p.requires.map(connectorName).join(", ") })}</p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <Pager {...page.pager} />
      {removing && (
        <Dialog open onOpenChange={(o) => !o && setRemoving(null)}>
          <DialogContent
            title={t("plugins.removeTitle", { name: removing.name })}
            description={t("plugins.removeHint")}
            footer={
              <>
                <Button onClick={() => setRemoving(null)}>{t("common.cancel")}</Button>
                <Button variant="danger" disabled={removePlugin.isPending} onClick={() => removePlugin.mutate(removing.id, { onSuccess: () => setRemoving(null) })}>
                  {t("agent.remove")}
                </Button>
              </>
            }
          />
        </Dialog>
      )}
    </>
  );
}

function CatalogPluginDialog({ plugin, onClose }: { plugin: CatalogPlugin; onClose: () => void }) {
  const { t } = useTranslation();
  const { addPlugin } = useSkillActions();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={plugin.name}
        description={plugin.description}
        className="w-[min(600px,94vw)]"
        footer={
          <>
            <Button onClick={onClose}>{t("common.close")}</Button>
            {!plugin.installed && (
              <Button variant="primary" disabled={addPlugin.isPending} onClick={() => addPlugin.mutate(plugin.slug, { onSuccess: onClose })}>
                {t("customize.addShort")}
              </Button>
            )}
          </>
        }
      >
        <div className="grid gap-2 px-[18px] py-3 text-[12.5px]">
          <h3 className="font-semibold">{t("plugins.skills")}</h3>
          <ul className="list-disc pl-5">
            {plugin.skills.map((s) => (
              <li key={s.name} className="wrap-anywhere">
                <span className="font-mono">/{s.name}</span> <span className="text-mute">{s.description}</span>
              </li>
            ))}
          </ul>
          <h3 className="font-semibold">{t("plugins.prompts")}</h3>
          <ul className="list-disc pl-5">
            {plugin.prompts.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
          {plugin.requires.length > 0 && (
            <p className="text-warn wrap-anywhere">{t("plugins.needsHint", { names: plugin.requires.map(connectorName).join(", ") })}</p>
          )}
          {addPlugin.isError && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorMessage(t, addPlugin.error)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ImportDialog({ file, preview, onClose }: { file: File; preview: PluginImport; onClose: () => void }) {
  const { t } = useTranslation();
  const { importPlugin } = useSkillActions();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("plugins.importTitle", { name: preview.name })}
        description={preview.description || t("skills.importHint")}
        className="w-[min(760px,94vw)]"
        footer={
          <>
            <Button onClick={onClose}>{t("common.cancel")}</Button>
            <Button variant="primary" disabled={preview.exists || importPlugin.isPending} onClick={() => importPlugin.mutate(file, { onSuccess: onClose })}>
              {t("customize.addShort")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3 px-[18px] py-3 text-[12.5px]">
          {preview.exists && <p className="text-rec">{t("plugins.exists", { name: preview.name })}</p>}
          <p className="text-mute">{t("skills.importHint")}</p>
          {preview.skills.map((s) => (
            <section key={s.name} aria-label={s.name} className="grid gap-1 rounded-md border border-line p-2">
              <h3 className="font-mono font-semibold">/{s.name}</h3>
              <p className="text-mute wrap-anywhere">{s.description}</p>
              {s.exists && <p className="text-mute">{t("plugins.skillShared", { name: s.name })}</p>}
              <pre className="max-h-48 overflow-auto rounded bg-bg p-2 font-mono text-[11.5px] whitespace-pre-wrap wrap-anywhere">{s.body}</pre>
            </section>
          ))}
          {preview.prompts.map((x) => (
            <section key={x.title} aria-label={x.title} className="grid gap-1 rounded-md border border-line p-2">
              <h3 className="font-semibold">{t("plugins.promptLabel", { title: x.title })}</h3>
              <pre className="max-h-32 overflow-auto rounded bg-bg p-2 font-mono text-[11.5px] whitespace-pre-wrap wrap-anywhere">{x.text}</pre>
            </section>
          ))}
          <IgnoredFiles files={preview.ignored} />
          {importPlugin.isError && (
            <p role="alert" className="text-rec wrap-anywhere">
              {errorMessage(t, importPlugin.error)}
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
