import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { errorMessage } from "@/api/client";
import { type Language, type SettingsValues, type Theme, useSettings, useUpdateSettings } from "@/api/settings";
import { Card, CardTitle, Pill } from "@/components/ui/card";
import { AgentCard } from "@/components/settings/AgentCard";
import { BackupCard } from "@/components/settings/BackupCard";
import { DataFolder } from "@/components/settings/DataFolder";
import { DesktopCard } from "@/components/settings/DesktopCard";
import { UpdatesCard } from "@/components/settings/UpdatesCard";
import { SystemCard } from "@/components/settings/SystemCard";
import { VoiceCard } from "@/components/settings/VoiceCard";
import { Input, Select } from "@/components/ui/input";
import { LANGUAGES } from "@/i18n";
import { isDraftLanguage } from "@/lib/translationStatus";

const THEMES: Theme[] = ["system", "light", "dark"];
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

const formGrid = "grid grid-cols-1 items-center gap-x-3.5 gap-y-2.5 sm:grid-cols-[200px_1fr]";

export function SettingsPage() {
  const { t } = useTranslation();
  const settings = useSettings();
  const update = useUpdateSettings();
  const data = settings.data;
  const v = data?.values;

  if (!v) {
    return (
      <section className="flex flex-1 flex-col p-6 text-mute">
        {settings.isError ? errorMessage(t, settings.error) : t("common.loading")}
      </section>
    );
  }

  const save = (changes: Partial<SettingsValues>) => update.mutate(changes);

  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h2 className="flex-1 text-base font-semibold">{t("settings.title")}</h2>
      </header>
      <div className="min-h-0 flex-1 overflow-auto px-6 py-5">
        {/* One column up to ~1500px wide; beyond that, two newspaper-style columns: each card
            sits right under the previous one, with no gaps from rows of unequal height. */}
        <div className="mx-auto max-w-[1100px] gap-4 min-[1500px]:max-w-[1800px] min-[1500px]:columns-2 [&>*]:mb-4 [&>*]:break-inside-avoid">
        <Card className={formGrid}>
          <CardTitle className="col-span-full">{t("settings.interface")}</CardTitle>
          <Row label={t("settings.language")} htmlFor="s-lang">
            <div className="flex flex-wrap items-center gap-2">
              <Select
                id="s-lang"
                value={v["ui.language"]}
                onChange={(e) => save({ "ui.language": e.target.value as Language })}
              >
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
        </Card>

        <Card className={formGrid}>
          <CardTitle className="col-span-full">{t("settings.providers")}</CardTitle>
          <UrlField id="s-ollama" label={t("settings.ollamaUrl")} settingKey="providers.ollama.base_url" value={v["providers.ollama.base_url"]} />
          <UrlField id="s-lms" label={t("settings.lmstudioUrl")} settingKey="providers.lmstudio.base_url" value={v["providers.lmstudio.base_url"]} />
          <span />
          <span className="text-[12.5px] text-mute">{t("settings.localOnly")}</span>
        </Card>

        <Card className={formGrid}>
          <CardTitle className="col-span-full">{t("settings.chats")}</CardTitle>
          <Row label={t("settings.autoTitle")} htmlFor="s-title">
            <label className="flex items-center gap-1.5">
              <input
                id="s-title"
                type="checkbox"
                checked={v["chat.auto_title"]}
                onChange={(e) => save({ "chat.auto_title": e.target.checked })}
              />
              <span className="wrap-anywhere">{t("settings.autoTitleHint")}</span>
            </label>
          </Row>
          <Row label={t("settings.autoSummarize")} htmlFor="s-summary">
            <label className="flex items-center gap-1.5">
              <input
                id="s-summary"
                type="checkbox"
                checked={v["chat.auto_summarize"]}
                onChange={(e) => save({ "chat.auto_summarize": e.target.checked })}
              />
              <span className="wrap-anywhere">{t("settings.autoSummarizeHint")}</span>
            </label>
          </Row>
        </Card>

        <VoiceCard />

        <AgentCard />

        <BackupCard />

        <DesktopCard />

        <UpdatesCard />

        <SystemCard />

        <Card className={formGrid}>
          <CardTitle className="col-span-full">{t("settings.data")}</CardTitle>
          <Row label={t("settings.folder")}>
            <DataFolder />
          </Row>
          <Row label={t("settings.saveToFiles")} htmlFor="s-files">
            <label className="flex items-center gap-1.5">
              <input
                id="s-files"
                type="checkbox"
                checked={v["storage.save_to_files"]}
                onChange={(e) => save({ "storage.save_to_files": e.target.checked })}
              />
              <span className="wrap-anywhere">{t("settings.saveToFilesHint")}</span>
            </label>
          </Row>
        </Card>
        </div>
      </div>
    </section>
  );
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
