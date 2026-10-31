// The chat's model in the header, as a menu (like other chat apps): the installed models of the
// chat's provider and the user's AIs, to switch at once; "All settings…" opens the full panel.
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useModels, useUpdateChat } from "@/api/chats";
import { useMyAIs } from "@/api/myai";
import type { ChatDetail } from "@/api/types";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export function ModelMenu({ chat, onAllSettings }: { chat: ChatDetail; onAllSettings: () => void }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const listed = useModels(chat.ai_id ? null : chat.provider).data;
  const models = Array.isArray(listed) ? listed : []; // a provider that is not running answers with an error
  const ais = (useMyAIs().data?.items ?? []).filter((a) => a.status !== "archived" && !a.unusable_reason);
  const ai = ais.find((a) => a.id === chat.ai_id);
  const current = ai?.name ?? chat.model ?? t("chat.pickModel");
  const item = "flex items-center gap-2";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="flex max-w-56 items-center gap-1 rounded-full border border-line bg-panel px-3 py-1 text-[13px] hover:border-acc"
          title={t("chat.modelChipHint")}
        >
          <span className="truncate">{current}</span>
          <ChevronDown aria-hidden className="size-3.5 shrink-0 text-mute" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70vh] min-w-64 overflow-y-auto">
        {!chat.ai_id && (
          <>
            <p className="px-2.5 pt-1 pb-0.5 text-xs text-mute">{t(`providers.${chat.provider ?? "ollama"}`)}</p>
            {models.length === 0 && <p className="px-2.5 py-1 text-xs text-mute">{t("chat.noModelsListed")}</p>}
            {models.map((m) => (
              <DropdownMenuItem key={m.name} className={item} onSelect={() => m.name !== chat.model && update.mutate({ model: m.name })}>
                <span className="min-w-0 flex-1 truncate font-mono text-[13px]">{m.name}</span>
                {m.name === chat.model && <Check aria-hidden className="size-4 text-acc" />}
              </DropdownMenuItem>
            ))}
          </>
        )}
        {ais.length > 0 && (
          <>
            {!chat.ai_id && <DropdownMenuSeparator />}
            <p className="px-2.5 pt-1 pb-0.5 text-xs text-mute">{t("providers.myai")}</p>
            {ais.map((a) => (
              <DropdownMenuItem key={a.id} className={item} onSelect={() => a.id !== chat.ai_id && update.mutate({ ai_id: a.id })}>
                <span className="min-w-0 flex-1 truncate">
                  {a.name} · v{a.version}
                </span>
                {a.id === chat.ai_id && <Check aria-hidden className="size-4 text-acc" />}
              </DropdownMenuItem>
            ))}
          </>
        )}
        <DropdownMenuSeparator />
        {/* everything else (provider, system prompt, model settings, Agent…) is in the panel */}
        <DropdownMenuItem className={item} onSelect={onAllSettings}>
          <SlidersHorizontal aria-hidden className="size-4 text-mute" />
          {t("chat.allSettings")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
