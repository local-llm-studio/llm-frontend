import { useQuery } from "@tanstack/react-query";
import { Mic } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAgent } from "@/api/agent";
import { useLlamaStatus } from "@/api/llama";
import { api } from "@/api/client";
import { useFolders } from "@/api/folders";
import { useTraining } from "@/api/myai";
import { usePulls } from "@/api/models";
import { useChat, useLoadedModels, useProviders } from "@/api/chats";
import { useHealth, useSettings } from "@/api/settings";
import { useSystem } from "@/api/system";
import { cn } from "@/lib/utils";
import { ResourceReadouts } from "./ResourceReadouts";
import { activeChatId, useUi } from "@/stores/ui";
import { useVoice } from "@/stores/voice";

const WAKE_HEARD_MS = 6000;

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

/** Running downloads and evaluations stay visible in every mode (so leaving a page hides nothing). */
function WorkChips() {
  const { t } = useTranslation();
  const pulls = usePulls().data ?? [];
  const runs = useQuery({
    queryKey: ["evals", "runs", "all"],
    queryFn: () => api<{ status: string }[]>("/api/evals/runs"),
    refetchInterval: 10_000,
  }).data;
  const training = useTraining().data?.job;
  const downloading = pulls.filter((j) => j.status === "running").length;
  const evaluating = (runs ?? []).filter((r) => r.status === "running").length;
  const voice = useVoice();
  const wakeListening = voice.mode === "wake" && voice.mic !== "idle";
  const wakePhrase = useSettings().data?.values["voice.wake_phrase"] || "Hey";
  // what it heard instead of the phrase, for a few seconds (so you can tell it hears you)
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!voice.wakeHeard) return;
    const timer = setTimeout(() => setNow(Date.now()), WAKE_HEARD_MS + 50);
    return () => clearTimeout(timer);
  }, [voice.wakeHeard]);
  const heard = voice.wakeHeard && Math.max(now, voice.wakeHeard.at) - voice.wakeHeard.at < WAKE_HEARD_MS ? voice.wakeHeard.text : null;
  return (
    <>
      {wakeListening && (
        // rule V-1: always visible while the mic listens for the wake phrase
        <span className="flex items-center gap-1 rounded-sm bg-white/10 px-1.5" title={t("status.wakeHint")}>
          <Mic aria-hidden className="size-3" />
          {heard ? t("status.wakeHeard", { text: heard }) : t("status.wake", { phrase: wakePhrase })}
        </span>
      )}
      {downloading > 0 && <span className="rounded-sm bg-white/10 px-1.5">{t("status.downloading", { count: downloading })}</span>}
      {evaluating > 0 && <span className="rounded-sm bg-white/10 px-1.5">{t("status.evaluating", { count: evaluating })}</span>}
      {training && ["running", "stopping"].includes(training.status) && (
        <span className="rounded-sm bg-white/10 px-1.5">
          {training.stage === "train" && training.max_steps
            ? t("status.trainingStep", { name: training.ai_name, step: training.step ?? 0, total: training.max_steps })
            : t("status.training", { name: training.ai_name, stage: t(`myai.stages.${training.stage}`) })}
        </span>
      )}
    </>
  );
}

/** Always visible while the microphone is open (privacy: you can see when it listens). */
function MicIndicator() {
  const { t } = useTranslation();
  const mic = useVoice((s) => s.mic);
  const mode = useVoice((s) => s.mode);
  if (mic === "idle") return null;
  return (
    <span role="status" className="flex items-center gap-1.5 font-semibold text-white">
      <i aria-hidden className="inline-block size-2 rounded-full bg-rec motion-safe:animate-pulse" />
      {t(mode === "always" ? "status.micHandsFree" : "status.micOn")}
    </span>
  );
}

/** Create & Train: running work, then the GPU, VRAM and RAM of this computer. */
function StudioStatus() {
  const { t } = useTranslation();
  const gpu = useSystem().data?.gpu;
  return (
    <>
      <MicIndicator />
      <WorkChips />
      {/* narrow windows and phones: the running work only */}
      {gpu?.status === "ok" && <span className="max-[899px]:hidden">{t("status.gpu", { name: gpu.name })}</span>}
      <span className="contents max-[899px]:hidden">
        <ResourceReadouts voice={false} />
      </span>
    </>
  );
}

// Chat mode: provider connection, loaded model, auto-save state, then voice device, VRAM and RAM.
// Create & Train mode: running work, GPU, VRAM and RAM. Running work shows in both.
export function StatusBar() {
  const mode = useUi((s) => s.mode);
  const page = useUi((s) => s.page);
  const { t } = useTranslation();
  const studio = mode === "studio" && page !== "settings";

  return (
    <footer
      aria-label={t("status.label")}
      className="col-span-full flex items-center gap-[18px] overflow-hidden bg-rail px-3.5 text-xs whitespace-nowrap text-rail-ink"
    >
      {studio ? <StudioStatus /> : <ChatStatus />}
    </footer>
  );
}

function ChatStatus() {
  const { t } = useTranslation();
  const health = useHealth();
  const settings = useSettings();
  const providers = useProviders();
  const chatId = useUi(activeChatId);
  const chat = useChat(chatId);
  const agent = useAgent();
  const folders = useFolders();
  // T-20b: in a project that links a folder, the AI may use the folder's files with Agent mode off
  const projectRoot =
    chat.data && chat.data.kind === "chat" && !chat.data.agent_mode && agent.data?.settings.enabled
      ? ((folders.data ?? []).find((f) => f.id === chat.data?.folder_id)?.root_path ?? null)
      : null;
  const saveFiles = settings.data?.values["storage.save_to_files"];

  // a chat with a My AI answers through the engine in the app when Settings › My AI says so
  const builtin = !!chat.data?.ai_id && settings.data?.values["myai.engine"] === "builtin";
  const engine = useLlamaStatus(builtin).data;
  const providerName = chat.data?.provider ?? settings.data?.values["chat.last_provider"] ?? "ollama";
  const provider = builtin ? undefined : providers.data?.find((p) => p.name === providerName);
  const canListLoaded = !!provider?.reachable && !!provider.capabilities.can_list_loaded;
  const loaded = useLoadedModels(provider?.name ?? null, canListLoaded);
  const displayName = t(`providers.${builtin ? "llamacpp" : providerName}`, { defaultValue: providerName });

  let loadedText = t("status.loaded", { model: t("common.notAvailable") });
  if (canListLoaded && loaded.data) {
    loadedText = loaded.data.length
      ? t("status.loaded", { model: loaded.data.join(", ") })
      : t("status.loadedNone");
  }
  if (builtin && engine) {
    loadedText = engine.running && engine.model ? t("status.loaded", { model: engine.model }) : t("status.loadedNone");
  }
  // the engine starts with the next message: downloaded is as good as connected
  const tone = builtin ? (!engine ? "pending" : engine.installed ? "ok" : "down") : !provider ? "pending" : provider.reachable ? "ok" : "down";
  let providerText = !provider ? t("status.checking") : t(provider.reachable ? "chat.providerOk" : "chat.providerDown", { provider: displayName });
  if (builtin) {
    providerText = !engine
      ? t("status.checking")
      : engine.installed
        ? t("status.engineReady", { provider: displayName })
        : t("status.engineMissing", { provider: displayName });
  }

  return (
    <>
      {health.isError ? (
        <span role="status">
          <Dot tone="down" />
          {t("status.backendDown")}
        </span>
      ) : (
        <span role="status">
          <Dot tone={tone} />
          {providerText}
        </span>
      )}
      <MicIndicator />
      <WorkChips />
      {chat.data?.agent_mode && (
        <span
          className="rounded-sm bg-warn px-1.5 font-semibold tracking-wide text-black"
          title={t(chat.data.agent_grants?.auto ? "status.agentAutoHint" : "status.agentHint")}
        >
          {t(chat.data.agent_grants?.auto ? "status.agentAuto" : "status.agent")}
        </span>
      )}
      {projectRoot && (
        <span className="rounded-sm border border-line px-1.5 wrap-anywhere" title={t("status.projectFolderHint", { path: projectRoot })}>
          {t("status.projectFolder")}
        </span>
      )}
      {/* narrow windows and phones: only what matters while chatting fits */}
      {(provider?.reachable || (builtin && engine?.installed)) && (
        <span
          className="max-[899px]:hidden"
          title={canListLoaded || builtin ? undefined : t("status.loadedUnsupported", { provider: displayName })}
        >
          {loadedText}
        </span>
      )}
      {saveFiles !== undefined && (
        <span className="max-[899px]:hidden">{saveFiles ? t("status.autosaveFiles") : t("status.autosaveDb")}</span>
      )}
      <span className="contents max-[899px]:hidden">
        <ResourceReadouts />
      </span>
    </>
  );
}
