import { useTranslation } from "react-i18next";
import { useChatAgentState } from "@/api/agent";
import { useSaveTemplate } from "@/api/templates";
import { useState } from "react";
import { useChat, useModels, useProviders, useSummarize, useUpdateChat } from "@/api/chats";
import { useKnowledgeStatus } from "@/api/knowledge";
import { errorMessage, errorText } from "@/api/client";
import type { ChatDetail, ProviderName } from "@/api/types";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { MODEL_SELECT_ID } from "@/pages/ChatPage";
import { ContextMeter } from "./ContextMeter";
import { PivotSetting } from "./PivotSetting";
import { ParamFields } from "./ParamFields";
import { SystemPromptField } from "./SystemPromptField";
import { useUi } from "@/stores/ui";

const label = "grid gap-[3px] text-[12.5px] text-mute";

// Provider, model, system prompt and model settings for the open chat, plus the context meter.
export function ChatSettingsPanel() {
  const { t } = useTranslation();
  const chatId = useUi((s) => s.selectedChatId);
  const chat = useChat(chatId);

  return (
    <aside aria-label={t("panel.label")} className="flex flex-col gap-3 overflow-auto border-l border-line bg-panel p-3.5">
      <h3 className="text-[13px] font-semibold text-mute">{t("panel.title")}</h3>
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
  const provider = providers.data?.find((p) => p.name === chat.provider);
  const modelContext = models.data?.find((m) => m.name === chat.model)?.context_length ?? null;
  // Ollama: the chat's own setting. LM Studio: the value the model was loaded with.
  const contextLimit = provider?.capabilities.context_per_request ? (chat.params.num_ctx ?? null) : modelContext;

  return (
    <>
      <label className={label}>
        {t("panel.provider")}
        <Select
          className="w-full"
          value={chat.provider ?? "ollama"}
          onChange={(e) => update.mutate({ provider: e.target.value as ProviderName, model: null })}
        >
          {(providers.data ?? []).map((p) => (
            <option key={p.name} value={p.name}>
              {t(`providers.${p.name}`)}
            </option>
          ))}
        </Select>
      </label>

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
        {models.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, models.error)}</span>}
        {models.isSuccess && names.length === 0 && (
          <span className="wrap-anywhere">
            {t("panel.noModels", { provider: t(`providers.${chat.provider ?? "ollama"}`) })}
          </span>
        )}
      </div>

      <SystemPromptField chatId={chat.id} value={chat.system_prompt} />
      <SaveAsTemplate chat={chat} />

      <ParamFields chat={chat} contextPerRequest={!!provider?.capabilities.context_per_request} modelContext={modelContext} />

      <ContextMeter messages={chat.messages} limit={contextLimit} />
      <SummarizeButton chatId={chat.id} hasSummary={!!chat.summary} />

      <KnowledgeSwitch chatId={chat.id} on={chat.use_knowledge} />

      <label className="flex items-start gap-2 text-[12.5px]">
        <input
          type="checkbox"
          className="mt-0.5"
          checked={chat.use_memory}
          onChange={(e) => update.mutate({ use_memory: e.target.checked })}
        />
        <span>
          {t("memory.useInChat")}
          <span className="block text-mute">{t("memory.useInChatHint")}</span>
        </span>
      </label>

      <PivotSetting chat={chat} />

      <AgentSwitch chat={chat} />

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

      {update.isError && (
        <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
          {errorMessage(t, update.error)}
        </p>
      )}
    </>
  );
}

/** Fold older messages into a summary now, instead of waiting for the chat to near its limit. */
function SummarizeButton({ chatId, hasSummary }: { chatId: string; hasSummary: boolean }) {
  const { t } = useTranslation();
  const summarize = useSummarize(chatId);
  return (
    <div className="grid gap-1 text-[12.5px]">
      <Button size="sm" className="justify-self-start" disabled={summarize.isPending} onClick={() => summarize.mutate()}>
        {summarize.isPending ? t("chat.summarizing") : t("panel.summarize")}
      </Button>
      <span className="text-mute">{t(hasSummary ? "panel.summarizeAgainHint" : "panel.summarizeHint")}</span>
      {summarize.isError && (
        <span role="alert" className="text-rec wrap-anywhere">
          {errorMessage(t, summarize.error)}
        </span>
      )}
    </div>
  );
}

/** "Use my documents": off until the rag extra and an embedding model are set up. */
function KnowledgeSwitch({ chatId, on }: { chatId: string; on: boolean }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chatId);
  const status = useKnowledgeStatus().data;
  const why = !status
    ? null
    : !status.installed
      ? t("knowledge.switchNotInstalled")
      : !status.embed_model
        ? t("knowledge.chooseModelFirst")
        : !status.documents
          ? t("knowledge.switchNoDocuments")
          : null;
  return (
    <label className="flex items-start gap-2 text-[12.5px]">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={on}
        disabled={!!why && !on}
        onChange={(e) => update.mutate({ use_knowledge: e.target.checked })}
      />
      <span>
        {t("knowledge.useInChat")}
        <span className="block text-mute">{why ?? t("knowledge.useInChatHint")}</span>
      </span>
    </label>
  );
}

/** Agent mode for this chat: off by default; unavailable (with the reason) when the master switch
 * is off, the app runs as administrator, or the model cannot call tools. */
function AgentSwitch({ chat }: { chat: ChatDetail }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const state = useChatAgentState(chat.id, chat.model).data;
  const why = state && !state.available ? errorText(t, state.reason ?? "UNKNOWN") : null;
  return (
    <label className="flex items-start gap-2 text-[12.5px]">
      <input
        type="checkbox"
        className="mt-0.5"
        checked={chat.agent_mode}
        disabled={!!why && !chat.agent_mode}
        onChange={(e) => update.mutate({ agent_mode: e.target.checked })}
      />
      <span>
        {t("agent.useInChat")}
        {chat.agent_mode && why ? (
          <span className="block text-warn wrap-anywhere">{why}</span>
        ) : (
          <span className="block text-mute wrap-anywhere">{why ?? t("agent.useInChatHint")}</span>
        )}
      </span>
    </label>
  );
}

/** Keep this chat's system prompt, model and settings in the prompt library. */
function SaveAsTemplate({ chat }: { chat: ChatDetail }) {
  const { t } = useTranslation();
  const save = useSaveTemplate();
  const [name, setName] = useState<string | null>(null);
  if (name === null)
    return (
      <div className="grid gap-1 text-[12.5px]">
        <Button size="sm" className="justify-self-start" disabled={!chat.system_prompt.trim()} onClick={() => setName(chat.title)}>
          {t("templates.saveFromChat")}
        </Button>
        {save.isSuccess && <span className="text-ok">{t("templates.savedFromChat")}</span>}
      </div>
    );
  return (
    <form
      className="grid gap-1.5 text-[12.5px]"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          {
            draft: {
              name: name.trim(),
              system_prompt: chat.system_prompt,
              provider: chat.provider,
              model: chat.model,
              params: chat.params,
              tags: [],
              use_knowledge: chat.use_knowledge,
              use_memory: chat.use_memory,
              agent_mode: chat.agent_mode,
              pivot_lang: chat.pivot_lang,
              purpose: "custom",
            },
          },
          { onSuccess: () => setName(null) },
        );
      }}
    >
      <label className="grid gap-1 text-mute">
        {t("templates.name")}
        <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {save.isError && <span className="text-rec wrap-anywhere">{errorMessage(t, save.error)}</span>}
      <div className="flex gap-1.5">
        <Button size="sm" type="submit" variant="primary" disabled={!name.trim() || save.isPending}>
          {t("common.save")}
        </Button>
        <Button size="sm" type="button" onClick={() => setName(null)}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}
