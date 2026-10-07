import { useTranslation } from "react-i18next";
import { useChat, useLoadedModels, useProviders } from "@/api/chats";
import { useHealth, useSettings } from "@/api/settings";
import { cn } from "@/lib/utils";
import { ResourceReadouts } from "./ResourceReadouts";
import { useUi } from "@/stores/ui";

function Dot({ tone }: { tone: "ok" | "down" | "pending" }) {
  return (
    <i
      aria-hidden
      className={cn(
        "mr-1.5 inline-block size-2 rounded-full",
        tone === "ok" ? "bg-status-dot" : tone === "down" ? "bg-rec" : "bg-rail-ink",
      )}
    />
  );
}

// Provider connection, loaded model, auto-save state, then voice device, VRAM and RAM.
export function StatusBar() {
  const { t } = useTranslation();
  const health = useHealth();
  const settings = useSettings();
  const providers = useProviders();
  const chatId = useUi((s) => s.selectedChatId);
  const chat = useChat(chatId);
  const saveFiles = settings.data?.values["storage.save_to_files"];

  const providerName = chat.data?.provider ?? settings.data?.values["chat.last_provider"] ?? "ollama";
  const provider = providers.data?.find((p) => p.name === providerName);
  const canListLoaded = !!provider?.reachable && !!provider.capabilities.can_list_loaded;
  const loaded = useLoadedModels(provider?.name ?? null, canListLoaded);
  const displayName = t(`providers.${providerName}`, { defaultValue: providerName });

  let loadedText = t("status.loaded", { model: t("common.notAvailable") });
  if (canListLoaded && loaded.data) {
    loadedText = loaded.data.length
      ? t("status.loaded", { model: loaded.data.join(", ") })
      : t("status.loadedNone");
  }

  return (
    <footer
      aria-label={t("status.label")}
      className="col-span-full flex items-center gap-[18px] overflow-hidden bg-rail px-3.5 text-xs whitespace-nowrap text-rail-ink"
    >
      {health.isError ? (
        <span role="status">
          <Dot tone="down" />
          {t("status.backendDown")}
        </span>
      ) : (
        <span role="status">
          <Dot tone={!provider ? "pending" : provider.reachable ? "ok" : "down"} />
          {!provider
            ? t("status.checking")
            : t(provider.reachable ? "chat.providerOk" : "chat.providerDown", { provider: displayName })}
        </span>
      )}
      {chat.data?.agent_mode && (
        <span
          className="rounded-sm bg-warn px-1.5 font-semibold tracking-wide text-black"
          title={t("status.agentHint")}
        >
          {t("status.agent")}
        </span>
      )}
      {provider?.reachable && (
        <span title={canListLoaded ? undefined : t("status.loadedUnsupported", { provider: displayName })}>
          {loadedText}
        </span>
      )}
      {saveFiles !== undefined && <span>{saveFiles ? t("status.autosaveFiles") : t("status.autosaveDb")}</span>}
      <ResourceReadouts />
    </footer>
  );
}
