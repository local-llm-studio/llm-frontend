import { useTranslation } from "react-i18next";

// Per-chat provider, model, system prompt and parameters. Filled in Phase 1 step 3.
export function ChatSettingsPanel() {
  const { t } = useTranslation();
  return (
    <aside aria-label={t("panel.label")} className="flex flex-col gap-3 overflow-auto border-l border-line bg-panel p-3.5">
      <h3 className="text-[13px] font-semibold text-mute">{t("panel.title")}</h3>
      <p className="text-[12.5px] text-mute wrap-anywhere">{t("panel.empty")}</p>
    </aside>
  );
}
