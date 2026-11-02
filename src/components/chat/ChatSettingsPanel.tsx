import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { MostLiked } from "@/components/chat/MostLiked";
import { useAgent, useChatAgentState } from "@/api/agent";
import { useChat, useModels, useProviders, useUpdateChat } from "@/api/chats";
import { quickTestPoor, useMyAIs } from "@/api/myai";
import { useSystem } from "@/api/system";
import { errorMessage, errorText } from "@/api/client";
import type { ChatDetail, ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";
import { MODEL_SELECT_ID } from "@/pages/ChatPage";
import { ContextMeter } from "./ContextMeter";
import { PivotSetting } from "./PivotSetting";
import { ParamFields } from "./ParamFields";
import { SystemPromptField } from "./SystemPromptField";
import { useChatPanel } from "@/api/settings";
import { CHAT_SHORTCUTS } from "@/lib/chatShortcuts";
import { activeChatId, useUi } from "@/stores/ui";

const label = "grid gap-[3px] text-[12.5px] text-mute";

// Provider, model, system prompt and model settings for the open chat, plus the context meter.
export function ChatSettingsPanel() {
  const { t } = useTranslation();
  const chatId = useUi(activeChatId);
  const chat = useChat(chatId);
  const [, setPanelOpen] = useChatPanel();

  return (
    <aside aria-label={t("panel.label")} className="flex flex-col gap-3 overflow-auto border-l border-line bg-panel p-3.5">
      <div className="flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-mute">{t("panel.title")}</h3>
        {/* wide windows: close it here (the model menu's All settings opens it); the phone drawer has its own ✕ */}
        <button
          type="button"
          className="rounded p-1 text-mute hover:bg-acc-soft hover:text-ink max-[899px]:hidden"
          aria-label={t("panel.hide")}
          title={`${t("panel.hide")} (${CHAT_SHORTCUTS.togglePanel.label})`}
          onClick={() => setPanelOpen(false)}
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {chat.data ? (
        <PanelFields key={chat.data.id} chat={chat.data} />
      ) : (
        <p className="text-[12.5px] text-mute wrap-anywhere">{t("panel.empty")}</p>
      )}
    </aside>
  );
}

function PanelFields({ chat }: { chat: ChatDetail }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const providers = useProviders();
  const models = useModels(chat.provider);
  const names = models.data?.map((m) => m.name) ?? [];
  // Keep a saved model visible even if the provider no longer lists it.
  const options = chat.model && !names.includes(chat.model) ? [chat.model, ...names] : names;
  // a model bigger than the graphics memory runs partly on the CPU: every answer is slow
  const gpu = useSystem().data?.gpu;
  const vram = gpu?.status === "ok" ? gpu.vram_total_bytes : null;
  const size = models.data?.find((m) => m.name === chat.model)?.size_bytes ?? null;
  const tooBigForGpu = vram != null && size != null && size > vram * 0.9;
  const provider = providers.data?.find((p) => p.name === chat.provider);
  const modelContext = models.data?.find((m) => m.name === chat.model)?.context_length ?? null;
  // Ollama: the chat's own setting. LM Studio: the value the model was loaded with.
  const contextLimit = provider?.capabilities.context_per_request ? (chat.params.num_ctx ?? null) : modelContext;
  // "My AI" is a choice of its own: picked here, then an AI in the model list.
  const [pickAI, setPickAI] = useState(false);
  const usesAI = !!chat.ai_id || pickAI;
  const locked = !!chat.ai_id;
  const chooseProvider = (value: string) => {
    if (value === "myai") return setPickAI(true);
    setPickAI(false);
    update.mutate({ ...(chat.ai_id ? { ai_id: null } : {}), provider: value as ProviderName, model: null });
  };

  return (
    <>
      <label className={label}>
        {t("panel.provider")}
        <Select className="w-full" value={usesAI ? "myai" : (chat.provider ?? "ollama")} onChange={(e) => chooseProvider(e.target.value)}>
          {(providers.data ?? []).map((p) => (
            <option key={p.name} value={p.name}>
              {t(`providers.${p.name}`)}
            </option>
          ))}
          <option value="myai">{t("providers.myai")}</option>
        </Select>
      </label>

      {usesAI ? (
        <AIPicker chat={chat} onPicked={() => setPickAI(false)} />
      ) : (
      <div className={label}>
        <label htmlFor={MODEL_SELECT_ID}>{t("panel.model")}</label>
        <div className="flex gap-1.5">
          <Select
            id={MODEL_SELECT_ID}
            className="w-full min-w-0"
            value={chat.model ?? ""}
            onChange={(e) => update.mutate({ model: e.target.value || null })}
          >
            <option value="">{t("panel.selectModel")}</option>
            {options.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
          <Button
            onClick={() => void models.refetch()}
            aria-label={t("panel.refreshModels")}
            title={t("panel.refreshModels")}
          >
            ↻
          </Button>
        </div>
        {tooBigForGpu && <span className="text-warn wrap-anywhere">{t("catalog.tooBigForGpu")}</span>}
        <MostLiked provider={chat.provider ?? "ollama"} model={chat.model} installed={names} onUse={(model) => update.mutate({ model })} />
        {models.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, models.error)}</span>}
        {models.isSuccess && names.length === 0 && (
          <span className="wrap-anywhere">
            {t("panel.noModels", { provider: t(`providers.${chat.provider ?? "ollama"}`) })}
          </span>
        )}
      </div>
      )}

      {/* While an AI is set, its settings come from My AI (edit them there: a new version). */}
      <fieldset disabled={locked} className="contents">
        <SystemPromptField chatId={chat.id} value={chat.system_prompt} />
      </fieldset>

      {/* the rest folds into sections (redesign A): what is used most stays open */}
      <PanelSection title={t("panel.sections.model")}>
        <fieldset disabled={locked} className="contents">
          <ParamFields chat={chat} contextPerRequest={!!provider?.capabilities.context_per_request} modelContext={modelContext} />
        </fieldset>
        <ContextMeter messages={chat.messages} limit={contextLimit} />
      </PanelSection>

      {/* my documents, web search and memory are switched in the message box's + menu */}
      <PanelSection title={t("panel.sections.language")} open={!!chat.pivot_lang}>
        <fieldset disabled={locked} className="contents">
          <PivotSetting chat={chat} />
        </fieldset>
      </PanelSection>

      <PanelSection title={t("panel.sections.agent")} open={chat.agent_mode}>
        <AgentSwitch chat={chat} locked={locked} />
        {chat.agent_mode && <AutoSwitch chat={chat} />}
      </PanelSection>

      <PanelSection title={t("panel.sections.answers")} open={chat.use_corrections}>
      <label className="flex items-start gap-2 text-[12.5px]">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={chat.use_corrections}
          onChange={(e) => update.mutate({ use_corrections: e.target.checked })}
        />
        <span>
          {t("review.useInChat")}
          <span className="block text-mute">{t("review.useInChatHint")}</span>
        </span>
      </label>
      </PanelSection>

      {update.isError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </p>
      )}
    </>
  );
}

/** A folding group of the panel: closed unless `open` (it is in use), a click opens it. */
function PanelSection({ title, open = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details open={open} className="group grid border-t border-line pt-2.5">
      <summary className="flex cursor-pointer list-none items-center justify-between text-[13px] font-semibold text-ink">
        {title}
        <ChevronDown aria-hidden className="size-4 text-mute transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2.5 grid gap-3">{children}</div>
    </details>
  );
}

/** Agent mode for this chat: off by default; unavailable (with the reason) when the master switch
 * is off, the app runs as administrator, or the model cannot call tools. */
function AgentSwitch({ chat, locked }: { chat: ChatDetail; locked: boolean }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const state = useChatAgentState(chat.id, chat.model).data;
  const why = state && !state.available ? errorText(t, state.reason ?? "UNKNOWN") : null;
  // what Agent mode adds to every message, from the real tool descriptions (tokens: an estimate)
  const chars = useAgent().data?.tool_spec_chars ?? 0;
  const { i18n } = useTranslation();
  return (
    <label className="flex items-start gap-2 text-[12.5px]">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={chat.agent_mode}
        // an AI decides Agent mode; turning it off is always possible
        disabled={(!!why || locked) && !chat.agent_mode}
        onChange={(e) => update.mutate({ agent_mode: e.target.checked })}
      />
      <span>
        {t("agent.useInChat")}
        {chat.agent_mode && why ? (
          <span className="block text-warn wrap-anywhere">{why}</span>
        ) : (
          <span className="block text-mute wrap-anywhere">{why ?? t("agent.useInChatHint")}</span>
        )}
        {chars > 0 && (
          <span className="block text-mute wrap-anywhere">
            {t("agent.costHint", {
              chars: formatNumber(chars, i18n.language, 0),
              tokens: formatNumber(Math.round(chars / 4 / 100) * 100, i18n.language, 0),
            })}
          </span>
        )}
      </span>
    </label>
  );
}

/** Auto mode (threat model T-15): reading and opening (T0, T1) run without asking; changes to
 * files and commands still ask. Only while Agent mode is on. */
function AutoSwitch({ chat }: { chat: ChatDetail }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const on = !!chat.agent_grants?.auto;
  return (
    <label className="flex items-start gap-2 pl-5 text-[12.5px]">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={on}
        onChange={(e) => update.mutate({ agent_auto: e.target.checked })}
      />
      <span className={on ? "text-warn" : undefined}>{t("agent.auto")}</span>
    </label>
  );
}

/** Provider "My AI": the model list is the user's AIs. One that cannot chat yet (archived, or
 * made from zero and not trained) is listed but cannot be picked. */
function AIPicker({ chat, onPicked }: { chat: ChatDetail; onPicked: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const ais = useMyAIs();
  const setPage = useUi((s) => s.setPage);
  const items = (ais.data?.items ?? []).filter((a) => a.status !== "archived" || a.id === chat.ai_id);

  return (
    <div className={label}>
      <label htmlFor={MODEL_SELECT_ID}>{t("panel.model")}</label>
      <Select
        id={MODEL_SELECT_ID}
        className="w-full min-w-0"
        value={chat.ai_id ?? ""}
        onChange={(e) => e.target.value && update.mutate({ ai_id: e.target.value }, { onSuccess: onPicked })}
      >
        <option value="">{t("myai.pick")}</option>
        {items.map((a) => (
          <option key={a.id} value={a.id} disabled={!!a.unusable_reason && a.id !== chat.ai_id}>
            {a.unusable_reason
              ? `${a.name} (${t(`myai.unusable.${a.unusable_reason}`)})`
              : `${a.name} · v${a.version}${quickTestPoor(a.quick_test) ? ` · ⚠ ${t("quality.low")}` : ""}`}
          </option>
        ))}
      </Select>
      {ais.isSuccess && items.length === 0 && <span className="wrap-anywhere">{t("myai.noneYet")}</span>}
      {(() => {
        // the chosen AI answered badly in its quick test: say so before it is relied on
        const chosen = items.find((a) => a.id === chat.ai_id);
        return chosen && quickTestPoor(chosen.quick_test) ? (
          <span role="status" className="text-warn wrap-anywhere">
            {t("quality.warn", { good: chosen.quick_test!.good, total: chosen.quick_test!.total })}
          </span>
        ) : null;
      })()}
      {chat.ai_id && (
        <span className="wrap-anywhere">
          {t("myai.lockedHint", { model: chat.model ?? "" })}{" "}
          <button type="button" className="text-acc underline" onClick={() => setPage("myai")}>
            {t("myai.openPage")}
          </button>
        </span>
      )}
      {update.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, update.error)}</span>}
    </div>
  );
}
