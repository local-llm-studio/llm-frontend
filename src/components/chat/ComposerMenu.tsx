// One "+" button in the message box: attach files, the prompt
// library, and the switches for this chat and the next message. Modes that change only the next
// message (deep research, drawing a picture) show as chips beside it. Think is its own button.
import { AudioLines, BookOpen, BookText, Brain, Database, Globe, Image as ImageIcon, Paperclip, Plus, StickyNote, Telescope, X } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ATTACH_ACCEPT } from "@/api/attachments";
import { useUpdateChat } from "@/api/chats";
import { useKnowledgeStatus } from "@/api/knowledge";
import type { ChatDetail } from "@/api/types";
import { IconButton } from "@/components/chat/IconButton";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { VoiceOptions } from "@/components/voice/VoiceControls";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface Props {
  chat: ChatDetail;
  onFiles: (files: FileList) => void;
  onPrompts: () => void;
  research: boolean;
  onResearch: (on: boolean) => void;
  /** null: pictures cannot be made (no engine or model downloaded) */
  imageMode: boolean | null;
  onImageMode: (on: boolean) => void;
}

const icon = "size-4 shrink-0 text-mute";

export function ComposerMenu({ chat, onFiles, onPrompts, research, onResearch, imageMode, onImageMode }: Props) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const knowledge = useKnowledgeStatus().data;
  const input = useRef<HTMLInputElement>(null);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const locked = !!chat.ai_id; // My AI fixes these settings
  // why "Use my documents" cannot be switched on yet (null: it can)
  const knowledgeWhy = !knowledge
    ? null
    : !knowledge.installed
      ? t("knowledge.switchNotInstalled")
      : !knowledge.embed_model
        ? t("knowledge.chooseModelFirst")
        : !knowledge.documents
          ? t("knowledge.switchNoDocuments")
          : null;
  // a switch keeps the menu open, so several can be changed in one go
  const keepOpen = (e: Event) => e.preventDefault();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <IconButton label={t("composer.more")} className="size-9">
            <Plus aria-hidden />
          </IconButton>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="min-w-64">
          <DropdownMenuItem className="flex items-center gap-2" onSelect={() => input.current?.click()}>
            <Paperclip aria-hidden className={icon} />
            {t("composer.addFiles")}
          </DropdownMenuItem>
          <DropdownMenuItem className="flex items-center gap-2" onSelect={onPrompts}>
            <BookText aria-hidden className={icon} />
            {t("prompts.open")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={!!chat.use_web}
            disabled={locked}
            title={t("web.useInChatHint")}
            onCheckedChange={(on) => {
              update.mutate({ use_web: on });
              if (!on) onResearch(false);
            }}
            onSelect={keepOpen}
          >
            <Globe aria-hidden className={icon} />
            {t("web.useInChat")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem checked={research} disabled={!chat.use_web} onCheckedChange={onResearch} onSelect={keepOpen}>
            <Telescope aria-hidden className={icon} />
            {t("web.research")}
          </DropdownMenuCheckboxItem>
          {imageMode !== null && (
            <DropdownMenuCheckboxItem checked={imageMode} onCheckedChange={onImageMode} onSelect={keepOpen}>
              <ImageIcon aria-hidden className={icon} />
              {t("images.mode")}
            </DropdownMenuCheckboxItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuCheckboxItem
            checked={chat.use_knowledge}
            disabled={locked || (!!knowledgeWhy && !chat.use_knowledge)}
            title={knowledgeWhy ?? t("knowledge.useInChatHint")}
            onCheckedChange={(on) => update.mutate({ use_knowledge: on })}
            onSelect={keepOpen}
          >
            <Database aria-hidden className={icon} />
            {t("knowledge.useInChat")}
          </DropdownMenuCheckboxItem>
          <DropdownMenuCheckboxItem
            checked={chat.use_memory}
            disabled={locked}
            title={t("memory.useInChatHint")}
            onCheckedChange={(on) => update.mutate({ use_memory: on })}
            onSelect={keepOpen}
          >
            <BookOpen aria-hidden className={icon} />
            {t("memory.useInChat")}
          </DropdownMenuCheckboxItem>
          {/* only a project's chat: what the user wrote in the project's Notes tab */}
          {chat.folder_id && (
            <DropdownMenuCheckboxItem
              checked={chat.use_notes ?? true}
              title={t("projectNotes.useInChatHint")}
              onCheckedChange={(on) => update.mutate({ use_notes: on })}
              onSelect={keepOpen}
            >
              <StickyNote aria-hidden className={icon} />
              {t("projectNotes.useInChat")}
            </DropdownMenuCheckboxItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="flex items-center gap-2" onSelect={() => setVoiceOpen(true)}>
            <AudioLines aria-hidden className={icon} />
            {t("voiceMode.settings")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <input
        ref={input}
        type="file"
        multiple
        accept={ATTACH_ACCEPT}
        className="hidden"
        aria-label={t("attach.add")}
        onChange={(e) => {
          if (e.target.files?.length) onFiles(e.target.files);
          e.target.value = "";
        }}
      />
      {voiceOpen && (
        <Dialog open onOpenChange={(o) => !o && setVoiceOpen(false)}>
          <DialogContent title={t("voiceMode.settings")} className="w-[min(560px,94vw)]">
            <div className="px-[18px] py-3">
              <VoiceOptions />
            </div>
          </DialogContent>
        </Dialog>
      )}
      {research && <Chip icon={Telescope} label={t("composer.researchChip")} onOff={() => onResearch(false)} />}
      {imageMode && <Chip icon={ImageIcon} label={t("composer.imageChip")} onOff={() => onImageMode(false)} />}
    </>
  );
}

function Chip({ icon: Icon, label, onOff }: { icon: typeof Plus; label: string; onOff: () => void }) {
  const { t } = useTranslation();
  return (
    <span className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-acc/50 bg-acc-soft px-2 text-[12.5px]">
      <Icon aria-hidden className="size-4" />
      {label}
      <button type="button" className="rounded p-0.5 text-mute hover:text-ink" aria-label={t("composer.turnOff", { name: label })} onClick={onOff}>
        <X aria-hidden className="size-3.5" />
      </button>
    </span>
  );
}

type ThinkMode = "auto" | "on" | "off";
const NEXT_THINK: Record<ThinkMode, ThinkMode> = { auto: "on", on: "off", off: "auto" };

/** Think first or answer at once, on the bar. Three modes, one click to the next: Auto (the app
 * decides for each question: small talk at once, hard questions think), On (always think) and Off
 * (never; much faster on a small GPU). */
export function ThinkButton({ chat }: { chat: ChatDetail }) {
  const { t } = useTranslation();
  const update = useUpdateChat(chat.id);
  const mode: ThinkMode = chat.params.think ?? "on";
  return (
    <button
      type="button"
      aria-pressed={mode !== "off"}
      aria-label={t(`think.label.${mode}`)}
      title={t(`think.${mode}`)}
      data-mode={mode}
      onClick={() => {
        const rest = { ...chat.params };
        delete rest.think;
        const next = NEXT_THINK[mode];
        update.mutate({ params: next === "on" ? rest : { ...rest, think: next } });
      }}
      className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md px-2.5 text-[13px] text-mute hover:bg-acc-soft hover:text-ink aria-pressed:text-acc"
    >
      <Brain aria-hidden className="size-4" />
      {t(`composer.think.${mode}`)}
    </button>
  );
}
