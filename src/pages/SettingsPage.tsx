import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type Language, type SettingsValues, type Theme, useHealth, useSettings, useUpdateSettings } from "@/api/settings";
import { AgentCard } from "@/components/settings/AgentCard";
import { BenchCard } from "@/components/settings/BenchCard";
import { BackupCard } from "@/components/settings/BackupCard";
import { DataFolder } from "@/components/settings/DataFolder";
import { DesktopCard } from "@/components/settings/DesktopCard";
import { SystemCard } from "@/components/settings/SystemCard";
import { ImagesCard } from "@/components/settings/ImagesCard";
import { MyAIEngineCard } from "@/components/settings/MyAIEngineCard";
import { OcrCard } from "@/components/settings/OcrCard";
import { PhoneCard } from "@/components/settings/PhoneCard";
import { PythonCard } from "@/components/settings/PythonCard";
import { UpdatesCard } from "@/components/settings/UpdatesCard";
import { VoiceCard } from "@/components/settings/VoiceCard";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { LANGUAGES } from "@/i18n";
import { cn } from "@/lib/utils";
import { isDraftLanguage } from "@/lib/translationStatus";
import { ActivityPage } from "@/pages/ActivityPage";
import { type SettingsTab, useUi } from "@/stores/ui";

const THEMES: Theme[] = ["system", "light", "dark"];
const TABS: SettingsTab[] = ["general", "providers", "myai", "voice", "system", "agent", "data", "updates"];
type UrlKey = "providers.ollama.base_url" | "providers.lmstudio.base_url";

function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <>
      <label htmlFor={htmlFor} className="wrap-anywhere">
        {label}
      </label>
      <div className="min-w-0">{children}</div>
    </>
  );
}

const formGrid = "settings-form";

/** One Settings page for every mode, in sections. */
export function SettingsPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const { settingsTab: tab, agentView } = useUi();
  const v = settings.data?.values;

  if (!v) {
    return (
      <section className="flex flex-1 flex-col p-6 text-mute">
        {settings.isError ? errorMessage(t, settings.error) : t("common.loading")}
      </section>
    );
  }

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="text-base font-semibold">{t("settings.title")}</h2>
        <span className="text-mute">· {t(`settings.tabs.${tab}`)}</span>
      </header>
      {/* the sections: a list on the left of wide windows, a row of tabs above on narrow ones */}
      <div className="flex min-h-0 flex-1 flex-col min-[900px]:flex-row">
        <nav className="shrink-0 border-b border-line bg-panel px-3 py-2 min-[900px]:w-52 min-[900px]:border-r min-[900px]:border-b-0 min-[900px]:py-4">
          <div role="tablist" aria-label={t("settings.sections")} aria-orientation="vertical" className="flex gap-1 overflow-x-auto min-[900px]:flex-col">
            {TABS.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => useUi.setState({ settingsTab: id, agentView: "settings" })}
                className={cn(
                  "shrink-0 rounded-lg px-3 py-2 text-left text-[13px] whitespace-nowrap",
                  tab === id ? "bg-acc-soft font-semibold text-acc" : "text-mute hover:bg-acc-soft hover:text-ink",
                )}
              >
                {t(`settings.tabs.${id}`)}
              </button>
            ))}
          </div>
        </nav>
        {/* One layout for every tab, so the Agent sub-tabs stay in the same place in both views. */}
        <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
          <div className="mx-auto grid max-w-[1000px] grid-cols-[minmax(0,1fr)] gap-4">
            {tab === "agent" && <SubTabs />}
            {tab === "agent" && agentView === "activity" ? <ActivityPage /> : <TabContent tab={tab} v={v} />}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Settings > Agent: the settings, or the log of every action. */
function SubTabs() {
  const { t } = useTranslation();
  const view = useUi((s) => s.agentView);
  return (
    <div role="tablist" aria-label={t("settings.tabs.agent")} className="flex gap-1 border-b border-line">
      {(["settings", "activity"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={view === id}
          onClick={() => useUi.setState({ agentView: id })}
          className={cn("-mb-px border-b-2 px-3.5 py-2 text-[13.5px]", view === id ? "border-acc font-semibold text-ink" : "border-transparent text-mute hover:text-ink")}
        >
          {t(id === "settings" ? "settings.agentSettings" : "nav.activity")}
        </button>
      ))}
    </div>
  );
}

function TabContent({ tab, v }: { tab: SettingsTab; v: SettingsValues }) {
  const { t } = useTranslation();
  const update = useUpdateSettings();
  const version = useHealth().data?.version;
  const save = (changes: Partial<SettingsValues>) => update.mutate(changes);
  const check = (
    id: string,
    key: "chat.auto_title" | "chat.web_search" | "chat.followups" | "chat.use_memory" | "storage.save_to_files",
    hint: string,
  ) => (
    <label className="flex items-center gap-1.5">
      <input id={id} type="checkbox" checked={v[key]} onChange={(e) => save({ [key]: e.target.checked })} />
      <span className="wrap-anywhere">{t(hint)}</span>
    </label>
  );

  switch (tab) {
    case "general":
      return (
        <>
          <Card className={formGrid}>
            <CardTitle className="col-span-full">{t("settings.interface")}</CardTitle>
            <Row label={t("settings.language")} htmlFor="s-lang">
              <div className="flex flex-wrap items-center gap-2">
                <Select id="s-lang" value={v["ui.language"]} onChange={(e) => save({ "ui.language": e.target.value as Language })}>
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {isDraftLanguage(l) ? `${t(`languages.${l}`)} · ${t("settings.draft")}` : t(`languages.${l}`)}
                    </option>
                  ))}
                </Select>
                {isDraftLanguage(v["ui.language"]) && (
                  <Pill tone="warn" title={t("settings.draftHint")}>
                    {t("settings.draft")}
                  </Pill>
                )}
              </div>
            </Row>
            <Row label={t("settings.theme")} htmlFor="s-theme">
              <Select id="s-theme" value={v["ui.theme"]} onChange={(e) => save({ "ui.theme": e.target.value as Theme })}>
                {THEMES.map((th) => (
                  <option key={th} value={th}>
                    {t(`settings.themes.${th}`)}
                  </option>
                ))}
              </Select>
            </Row>
            <Row label={t("settings.autoTitle")} htmlFor="s-title">
              {check("s-title", "chat.auto_title", "settings.autoTitleHint")}
            </Row>
            <Row label={t("settings.answerStyle")} htmlFor="s-style">
              <div className="flex flex-wrap items-center gap-2">
                <Select
                  id="s-style"
                  value={v["chat.answer_style"] ?? "rich"}
                  onChange={(e) => save({ "chat.answer_style": e.target.value as "rich" | "plain" })}
                >
                  <option value="rich">{t("settings.answerStyles.rich")}</option>
                  <option value="plain">{t("settings.answerStyles.plain")}</option>
                </Select>
                <span className="text-[12.5px] text-mute wrap-anywhere">{t("settings.answerStyleHint")}</span>
              </div>
            </Row>
            <Row label={t("settings.followups")} htmlFor="s-followups">
              {check("s-followups", "chat.followups", "settings.followupsHint")}
            </Row>
            <Row label={t("settings.webSearch")} htmlFor="s-web">
              {check("s-web", "chat.web_search", "settings.webSearchHint")}
            </Row>
            <Row label={t("settings.webPages")} htmlFor="s-web-pages">
              <div className="grid gap-1">
                <div className="flex flex-wrap items-center gap-3">
                  <Select
                    id="s-web-pages"
                    value={v["web.pages"] ?? 3}
                    onChange={(e) => save({ "web.pages": Number(e.target.value) as NonNullable<SettingsValues["web.pages"]> })}
                  >
                    {[3, 5, 8, 10].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </Select>
                  <label className="flex items-center gap-1.5">
                    {t("settings.researchPages")}
                    <Select
                      value={v["web.research_pages"] ?? 8}
                      onChange={(e) =>
                        save({ "web.research_pages": Number(e.target.value) as NonNullable<SettingsValues["web.research_pages"]> })
                      }
                    >
                      {[4, 8, 12, 16].map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </Select>
                  </label>
                </div>
                <span className="text-[12.5px] text-mute wrap-anywhere">{t("settings.webPagesHint")}</span>
              </div>
            </Row>
            {/* What new chats start with (each chat switches them in the message box) */}
            <Row label={t("settings.thinkFirst")} htmlFor="s-think">
              <div className="grid gap-1">
                <Select
                  id="s-think"
                  className="justify-self-start"
                  value={v["chat.think_mode"]}
                  onChange={(e) => save({ "chat.think_mode": e.target.value as SettingsValues["chat.think_mode"] })}
                >
                  {(["auto", "on", "off"] as const).map((m) => (
                    <option key={m} value={m}>
                      {t(`settings.thinkModes.${m}`)}
                    </option>
                  ))}
                </Select>
                <span className="text-[12.5px] text-mute wrap-anywhere">{t("settings.thinkFirstHint")}</span>
              </div>
            </Row>
            <Row label={t("settings.useMemory")} htmlFor="s-memory">
              {check("s-memory", "chat.use_memory", "settings.useMemoryHint")}
            </Row>
          </Card>
          <DesktopCard />
        </>
      );
    case "providers":
      return (
        <Card className={formGrid}>
          <CardTitle className="col-span-full">{t("settings.providers")}</CardTitle>
          <UrlField id="s-ollama" label={t("settings.ollamaUrl")} settingKey="providers.ollama.base_url" value={v["providers.ollama.base_url"]} />
          <UrlField id="s-lms" label={t("settings.lmstudioUrl")} settingKey="providers.lmstudio.base_url" value={v["providers.lmstudio.base_url"]} />
          {/* Loading the model again is often most of the wait before the first word */}
          <Row label={t("settings.keepAlive")} htmlFor="s-keep">
            <div className="grid gap-1">
              <Select
                id="s-keep"
                value={v["providers.ollama.keep_alive"] ?? "30m"}
                onChange={(e) => save({ "providers.ollama.keep_alive": e.target.value as SettingsValues["providers.ollama.keep_alive"] })}
              >
                {(["5m", "30m", "2h", "24h"] as const).map((k) => (
                  <option key={k} value={k}>
                    {t(`settings.keepAliveValues.${k}`)}
                  </option>
                ))}
              </Select>
              <span className="text-[12.5px] text-mute wrap-anywhere">{t("settings.keepAliveHint")}</span>
            </div>
          </Row>
          <span />
          <span className="text-[12.5px] text-mute">{t("settings.localOnly")}</span>
        </Card>
      );
    case "myai":
      return <MyAIEngineCard v={v} />;
    case "voice":
      return <VoiceCard />;
    case "system":
      return (
        <>
          <SystemCard />
          <div className="grid gap-4 min-[1100px]:grid-cols-2 [&>*]:content-start">
            <PythonCard />
            <ImagesCard />
            <OcrCard />
            <PhoneCard />
          </div>
        </>
      );
    case "agent":
      return (
        <>
          <AgentCard />
          <BenchCard />
        </>
      );
    case "data":
      return (
        <>
          <Card className={formGrid}>
            <CardTitle className="col-span-full">{t("settings.data")}</CardTitle>
            <Row label={t("settings.folder")}>
              <DataFolder />
            </Row>
            <Row label={t("settings.saveToFiles")} htmlFor="s-files">
              {check("s-files", "storage.save_to_files", "settings.saveToFilesHint")}
            </Row>
          </Card>
          <BackupCard />
        </>
      );
    case "updates":
      return (
        <>
          <UpdatesCard />
          <Card className="text-[12.5px]">
            <CardTitle>{t("settings.about")}</CardTitle>
            <p>{t("settings.aboutText", { version: version ?? "?" })}</p>
          </Card>
        </>
      );
  }
}

// Saves on blur; shows the backend's validation error (translated) under the field.
function UrlField({ id, label, settingKey, value }: { id: string; label: string; settingKey: UrlKey; value: string }) {
  const { t } = useTranslation();
  const update = useUpdateSettings();
  const [draft, setDraft] = useState(value);
  const errorId = `${id}-error`;

  return (
    <Row label={label} htmlFor={id}>
      <Input
        id={id}
        className="max-w-[340px]"
        value={draft}
        aria-invalid={update.isError || undefined}
        aria-describedby={update.isError ? errorId : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => draft !== value && update.mutate({ [settingKey]: draft })}
      />
      {update.isError && (
        <p id={errorId} role="alert" className="mt-1 text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </p>
      )}
    </Row>
  );
}
