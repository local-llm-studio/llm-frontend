import { ArrowDown, ArrowUp, Search, Square } from "lucide-react";
import { useAddRecord, useMyAIs } from "@/api/myai";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useActivateMessage, useBranch, useChat, useModels, useProviders } from "@/api/chats";
import { useFolders, useNewChat } from "@/api/folders";
import { api, errorMessage } from "@/api/client";
import { useChatPanel } from "@/api/settings";
import { usePinMessage, useRateMessage, useSaveCorrection } from "@/api/review";
import type { Message } from "@/api/types";
import { useVision } from "@/api/attachments";
import { PendingChips, isLongPaste, pastedFiles, useComposerFiles } from "@/components/chat/Attachments";
import { ComposerMenu, ThinkButton } from "@/components/chat/ComposerMenu";
import { ErrorBanner } from "@/components/chat/ErrorBanner";
import { IconButton } from "@/components/chat/IconButton";
import { CanvasHost } from "@/components/chat/CanvasPanel";
import { Followups } from "@/components/chat/Followups";
import { PICKER_ROWS, type PickerItem, PromptPicker, pickerItems as makePickerItems, pickerKey, skillCommand, slashQuery } from "@/components/chat/PromptPicker";
import { usePrompts } from "@/api/prompts";
import { usableSkills, useSkills } from "@/api/skills";
import { useImageStatus, useMakeImage } from "@/api/images";
import { COMPOSER_INSERT } from "@/components/chat/PythonRun";
import { MessageItem, type NoteTargets } from "@/components/chat/MessageItem";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { MicButton, VoiceBanner } from "@/components/voice/VoiceControls";
import { VoiceConversation, VoiceModeButton } from "@/components/voice/VoiceConversation";
import { chatShortcut } from "@/lib/chatShortcuts";
import { FindInChat } from "@/components/chat/FindInChat";
import { ModelMenu } from "@/components/chat/ModelMenu";
import { ChatCanvases } from "@/components/chat/CanvasPanel";
import { PinnedMessages } from "@/components/chat/PinnedMessages";
import { useStream } from "@/stores/stream";
import { useVoice } from "@/stores/voice";
import { isDrawRequest } from "@/lib/drawIntent";
import { useNarrow } from "@/lib/useNarrow";
import { activeChatId, useUi } from "@/stores/ui";

export const MODEL_SELECT_ID = "panel-model";
const FLASH = ["ring-2", "ring-acc", "ring-offset-2", "ring-offset-bg"];

/**
 * Saved path plus the reply that is streaming right now. The new branch starts under the user
 * message's parent, which covers a new message, a regenerated reply and an edited question.
 */
export function visibleMessages(saved: Message[], user: Message | null, assistant: Message | null): Message[] {
  if (!user || !assistant) return saved;
  const cut = user.parent_id ? saved.findIndex((m) => m.id === user.parent_id) : -1;
  return [...saved.slice(0, cut + 1), user, assistant];
}

const COMPOSER_MAX_PX = 160;

const QUOTE_MAX = 2000; // characters of a selection quoted into the box

/** Selected text as a Markdown quote ("> " before each line), to ask about it. */
export function quoteText(text: string): string {
  return text
    .trim()
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
}

export function ChatPage() {
  const { t } = useTranslation();
  const narrow = useNarrow();
  const [panelOpen, setPanelOpen] = useChatPanel();
  // phones: the panel is a drawer over the chat, closed by default (the saved choice is for wide screens)
  const panelDrawer = useUi((s) => s.panelDrawer);
  const setPanelDrawer = useUi((s) => s.setPanelDrawer);
  const togglePanel = () => (narrow ? setPanelDrawer(!panelDrawer) : setPanelOpen(!panelOpen));
  const chatId = useUi(activeChatId);
  const selectChat = useUi((s) => s.selectChat);
  // shown inside a project (Projects page): the chats it opens or makes stay there
  const projectId = useUi((s) => (s.page === "projects" ? s.projectId : null));
  const openChat = (id: string, focus?: string | null) =>
    projectId ? useUi.getState().openProjectChat(projectId, id, focus) : selectChat(id, focus);
  const chat = useChat(chatId);
  const create = useNewChat();
  const activate = useActivateMessage();
  const rate = useRateMessage();
  const pin = usePinMessage();
  const saveCorrection = useSaveCorrection();
  // a chat with a My AI: its answers can go into that AI's training data
  const myAIs = useMyAIs().data?.items ?? [];
  const aiId = chat.data?.ai_id;
  const chatAI = aiId ? (myAIs.find((a) => a.id === aiId) ?? null) : null;
  const addRecord = useAddRecord();
  const branch = useBranch();
  const providers = useProviders();
  // installed models of the reachable providers, for "Answer again with"
  const reachable = (name: "ollama" | "lmstudio") => (providers.data?.some((p) => p.name === name && p.reachable) ? name : null);
  const ollamaModels = useModels(reachable("ollama")).data;
  const lmstudioModels = useModels(reachable("lmstudio")).data;
  const otherModels = [
    ...(ollamaModels ?? []).map((x) => ({ provider: "ollama", model: x.name })),
    ...(lmstudioModels ?? []).map((x) => ({ provider: "lmstudio", model: x.name })),
  ];
  const stream = useStream();
  const [draft, setDraft] = useState("");
  const [research, setResearch] = useState(false); // the next question is a deep research
  const [promptsOpen, setPromptsOpen] = useState(false); // the prompt library list
  const [imageMode, setImageMode] = useState(false); // the next message draws a picture
  const imageStatus = useImageStatus().data;
  const makeImage = useMakeImage(chatId);
  const imageReady = !!imageStatus?.engine && !!imageStatus.models.length;
  // "draw a cat" as a normal message makes a picture (the text, to answer it instead)
  const [autoDrawn, setAutoDrawn] = useState<string | null>(null);
  const [drawHint, setDrawHint] = useState(false);
  // the chat a picture is being drawn for: its status shows only there
  const [drawingFor, setDrawingFor] = useState<string | null>(null);
  const drawingHere = drawingFor !== null && drawingFor === chatId;
  // next-message modes belong to the chat they were chosen in: another chat starts without them
  const [modesFor, setModesFor] = useState(chatId);
  if (modesFor !== chatId) {
    setModesFor(chatId);
    setImageMode(false);
    setResearch(false);
    setAutoDrawn(null);
    setDrawHint(false);
  }
  const openSettings = useUi((s) => s.openSettings);
  const [picker, setPicker] = useState({ query: "", active: 0 }); // the chosen row, for this query
  // the "/" list was closed (Esc, x, a click outside) for this text; it opens again when it changes
  const [dismissedFor, setDismissedFor] = useState<string | null>(null);
  const pickerBox = useRef<HTMLDivElement>(null);
  // The text came (partly) from speech: Agent mode treats such turns more strictly.
  const [fromVoice, setFromVoice] = useState(false);
  const files = useComposerFiles();
  const vision = useVision(chatId, chat.data?.model ?? null);
  // Images go only to models that can see them: say so before sending, not after.
  const imagesBlocked = files.hasImages && vision.data?.available === false;
  const [dragging, setDragging] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  // Find in this chat (Ctrl+F)
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFinding(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // text selected in an answer: a button by it asks about that part (it is quoted in the box)
  const [picked, setPicked] = useState<{ text: string; x: number; y: number } | null>(null);
  const pickSelection = () => {
    const sel = window.getSelection();
    const text = sel?.toString().trim() ?? "";
    if (!sel || !text || sel.rangeCount === 0 || !scroller.current?.contains(sel.anchorNode)) return setPicked(null);
    const range = sel.getRangeAt(0);
    const box = typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : { left: 0, width: 0, top: 0 };
    setPicked({ text: text.slice(0, QUOTE_MAX), x: box.left + box.width / 2, y: box.top });
  };
  const askAbout = (text: string) => {
    setDraft((d) => `${quoteText(text)}\n\n${d}`);
    setPicked(null);
    window.getSelection()?.removeAllRanges();
    requestAnimationFrame(() => composer.current?.focus());
  };

  // Fit the message box to its text (one line when empty), up to a few lines, then scroll.
  useLayoutEffect(() => {
    const box = composer.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(box.scrollHeight, COMPOSER_MAX_PX)}px`;
  }, [draft]);

  const streamingHere = stream.controller !== null && stream.chatId === chatId;
  const busy = stream.controller !== null;
  const data = chat.data;
  const messages = data
    ? visibleMessages(data.messages, streamingHere ? stream.userMessage : null, streamingHere ? stream.assistant : null)
    : [];
  const lastText = messages.at(-1)?.content;
  // a project's chat: its answers can become notes there, or in a linked project
  const folders = useFolders().data;
  const project = data?.folder_id ? folders?.find((f) => f.id === data.folder_id) : undefined;
  const noteTargets: NoteTargets | undefined = project && {
    own: { id: project.id, name: project.name },
    linked: (folders ?? []).filter((f) => project.links?.includes(f.id)).map((f) => ({ id: f.id, name: f.name, icon: f.icon })),
    save: (messageId, projectId) => {
      const answer = messages.find((x) => x.id === messageId);
      const question = messages.find((x) => x.id === answer?.parent_id)?.content ?? "";
      const head = question.split("\n")[0].trim().slice(0, 80) || t("projectNotes.untitled");
      const title = projectId === project.id ? head : t("projectNotes.fromProject", { name: project.name, title: head });
      return api(`/api/folders/${projectId}/notes`, { method: "POST", body: JSON.stringify({ title, body: answer?.content ?? "" }) });
    },
  };
  // "/name " with a skill's name closes the list; the message then uses that skill
  const skills = usableSkills(useSkills(draft.startsWith("/") || promptsOpen).data ?? []);
  const slash = skillCommand(draft, new Set(skills.map((s) => s.name))) ? null : slashQuery(draft);
  const pickerOpen = (slash !== null && dismissedFor !== draft) || promptsOpen;
  const savedPrompts = usePrompts(pickerOpen).data ?? [];
  const pickerItems = makePickerItems(skills, savedPrompts, slash ?? "").slice(0, PICKER_ROWS);
  const pickerActive = picker.query === (slash ?? "") ? Math.min(picker.active, Math.max(pickerItems.length - 1, 0)) : 0;
  const pickPrompt = (p: PickerItem) => {
    setDraft(p.skill ? `${p.title} ` : p.text);
    setPromptsOpen(false);
    composer.current?.focus();
  };
  const closePicker = () => {
    setPromptsOpen(false);
    if (slash !== null) setDismissedFor(draft); // keeps what was typed
  };
  // a click anywhere outside the list and the message box closes the list
  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!pickerBox.current?.contains(e.target as Node)) closePicker();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  });

  // A temporary chat is deleted as soon as another chat is opened.
  const temporaryOpen = useRef<string | null>(null);
  const qc = useQueryClient();
  useEffect(() => {
    if (data?.temporary && data.id === chatId) temporaryOpen.current = data.id;
  }, [data?.temporary, data?.id, chatId]);
  useEffect(() => {
    const left = temporaryOpen.current;
    if (left && left !== chatId) {
      temporaryOpen.current = null;
      void api(`/api/chats/${left}`, { method: "DELETE" }).catch(() => undefined).then(() => qc.removeQueries({ queryKey: ["chat", left] }));
    }
  }, [chatId, qc]);

  const focusId = useUi((s) => s.focusMessageId);
  const focusShown = !!focusId && messages.some((m) => m.id === focusId);

  // Follow new text only while the view is at the bottom: scrolling up to read stays put, and
  // the ↓ button (or sending a message) goes back to following.
  const [atBottom, setAtBottom] = useState(true);
  const toBottom = () => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAtBottom(true);
  };
  // another chat opens at its end
  const [shownChat, setShownChat] = useState(chatId);
  if (shownChat !== chatId) {
    setShownChat(chatId);
    setAtBottom(true);
  }
  useEffect(() => {
    if (focusId || !atBottom) return; // a search result scrolls to its message instead
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, lastText, focusId, atBottom]);

  // Scroll to the message picked in search, flash it, then go back to normal scrolling.
  useEffect(() => {
    if (!focusId || !focusShown) return;
    const el = document.getElementById(`msg-${focusId}`);
    el?.scrollIntoView({ block: "center" });
    el?.classList.add(...FLASH);
    useUi.setState({ focusMessageId: null });
    setTimeout(() => el?.classList.remove(...FLASH), 2000);
  }, [focusId, focusShown]);

  // Alt+N new chat, Alt+R answer the last question again, Alt+P show or hide the settings panel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const action = chatShortcut(e);
      if (!action) return;
      e.preventDefault();
      if (action === "newChat") {
        if (!create.pending) create.start(projectId, openChat);
      } else if (action === "togglePanel") {
        togglePanel();
      } else if (chatId && !busy) {
        const last = messages.at(-1);
        if (last?.role === "assistant" && last.status !== "streaming") void stream.regenerate(chatId, last.id);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  });

  // "Send to chat" under a Python output adds that text to the message box
  useEffect(() => {
    const onInsert = (e: Event) => {
      const text = (e as CustomEvent<string>).detail;
      if (typeof text === "string") setDraft((d) => (d ? `${d}\n\n${text}` : text));
      composer.current?.focus();
    };
    window.addEventListener(COMPOSER_INSERT, onInsert);
    return () => window.removeEventListener(COMPOSER_INSERT, onInsert);
  }, []);

  const send = (override?: string, voice = false) => {
    const text = (override ?? draft).trim();
    const auto = !imageMode && !voice && !files.files.length && isDrawRequest(text);
    if ((imageMode || (auto && imageReady)) && text && chatId && !makeImage.isPending) {
      // draw a picture on this PC instead of asking the chat model
      setDraft("");
      setAtBottom(true);
      setDrawHint(false);
      setAutoDrawn(auto ? text : null);
      setImageMode(false); // "Draw a picture" is for the next message only
      setDrawingFor(chatId);
      makeImage.mutate({ prompt: text, model: imageStatus?.models[0] ?? "sd15" });
      return;
    }
    setAutoDrawn(null);
    setDrawHint(auto && !imageReady && !!text);
    if (!text || !chatId || busy || files.uploading || imagesBlocked) return;
    setDraft("");
    setFromVoice(false);
    setAtBottom(true); // show the new question and its answer
    void stream.send(chatId, text, voice || fromVoice ? "voice" : "text", files.ids, research && !!data?.use_web);
    files.clear();
    setResearch(false);
  };

  // A transcript is added to what is already typed; with "Send after speaking" it is sent.
  const onTranscript = (text: string, autoSend: boolean) => {
    const combined = [draft.trim(), text].filter(Boolean).join(" ");
    if (autoSend) send(combined, true);
    else {
      setDraft(combined);
      setFromVoice(true);
    }
  };

  // the model picker is in the settings panel: open it first if it is hidden
  const chooseModel = () => {
    if (narrow) setPanelDrawer(true);
    else if (!panelOpen) setPanelOpen(true);
    requestAnimationFrame(() => document.getElementById(MODEL_SELECT_ID)?.focus());
  };

  if (!chatId) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center text-mute">
        <p className="font-semibold text-ink">{t("chat.emptyTitle")}</p>
        <p className="max-w-sm wrap-anywhere">{t("chat.emptyBody")}</p>
        <Button variant="primary" onClick={() => create.start(projectId, openChat)}>
          {t("chatList.newChat")}
        </Button>
      </section>
    );
  }

  return (
    <section className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      <VoiceConversation />
      <CanvasHost />
      <header className="flex flex-wrap items-center gap-2.5 px-[18px] py-2.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-medium">{data?.title || t("chat.untitled")}</h2>
          {data?.parent_chat_id && (
            <button
              type="button"
              className="block max-w-full truncate text-xs text-acc underline"
              onClick={() => openChat(data.parent_chat_id!, data.branched_from_message_id)}
            >
              {t("chat.branchedFrom", { title: data.parent_chat_title || t("chat.untitled") })}
            </button>
          )}
        </div>
        {/* the chat's model (or My AI): a menu to switch at once; All settings opens the panel */}
        {data && <ModelMenu chat={data} onAllSettings={chooseModel} />}
        <Button variant="ghost" onClick={() => useUi.getState().openDialog("share", chatId)} disabled={!data?.messages.length}>
          {t("chatMenu.share")}
        </Button>
        <ChatCanvases chatId={chatId} />
        <IconButton label={t("find.label")} shortcut="Ctrl+F" pressed={finding} onClick={() => setFinding(!finding)}>
          <Search aria-hidden />
        </IconButton>
      </header>
      {finding && <FindInChat key={chatId ?? ""} messages={messages} onClose={() => setFinding(false)} />}
      <PinnedMessages messages={messages} onUnpin={(id) => pin.mutate({ id, pinned: false })} />

      <div
        ref={scroller}
        className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-[18px] py-5 text-[15.5px] leading-[1.7]"
        onScroll={(e) => {
          const el = e.currentTarget;
          setAtBottom(el.scrollHeight - el.scrollTop - el.clientHeight < 48);
          setPicked(null);
        }}
        onMouseUp={pickSelection}
        onKeyUp={(e) => e.shiftKey && pickSelection()}
      >
        {picked && (
          <button
            type="button"
            className="fixed z-40 -translate-x-1/2 -translate-y-full rounded-md border border-line bg-panel px-2 py-1 text-xs shadow-md hover:bg-acc-soft"
            style={{ left: picked.x, top: picked.y - 6 }}
            onMouseDown={(e) => e.preventDefault()} // keep the selection while clicking
            onClick={() => askAbout(picked.text)}
          >
            {t("quote.ask")}
          </button>
        )}
        {chat.isError && <ErrorBanner>{errorMessage(t, chat.error)}</ErrorBanner>}
        {branch.isError && <ErrorBanner>{errorMessage(t, branch.error)}</ErrorBanner>}
        {data && messages.length === 0 && (
          // a new chat: a greeting and a few ways to start (a click puts the start in the box)
          <div className="m-auto grid max-w-[640px] justify-items-center gap-4 text-center wrap-anywhere">
            <p className="text-2xl font-semibold text-ink">{t("chat.greeting")}</p>
            <p className="text-mute">{t("chat.emptyBody")}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {(["email", "translate", "summary", "code"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className="rounded-full border border-line bg-panel px-3 py-1.5 text-[13px] hover:border-acc"
                  onClick={() => {
                    setDraft(t(`chat.starters.${k}.text`));
                    requestAnimationFrame(() => composer.current?.focus());
                  }}
                >
                  {t(`chat.starters.${k}.label`)}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div
            key={m.id}
            id={`msg-${m.id}`}
            className="mx-auto w-full max-w-[960px] flex flex-col rounded-[10px]"
          >
          <MessageItem
            message={m}
            providerUrl={providers.data?.find((p) => p.name === m.provider)?.base_url}
            busy={busy}
            isLast={m.id === messages.at(-1)?.id}
            thinking={streamingHere && stream.thinking && m.id === stream.assistant?.id}
            thinkingSince={streamingHere && m.id === stream.assistant?.id ? stream.thinkingSince : null}
            onStop={() => void stream.stop()}
            onRegenerate={(id) => {
              // a picture answer has no chat provider: draw it again, never ask the chat model
              const reply = messages.find((x) => x.id === id);
              const question = reply && !reply.provider ? messages.find((x) => x.id === reply.parent_id) : undefined;
              if (question && imageReady && !makeImage.isPending) {
                setAtBottom(true);
                setDrawingFor(chatId);
                makeImage.mutate({ prompt: question.content, model: imageStatus?.models[0] ?? "sd15" });
              } else if (question) setDrawHint(true);
              else void stream.regenerate(chatId, id);
            }}
            onContinue={
              // tested with LM Studio only; not in Agent mode or for pivot-translated answers
              providers.data?.find((p) => p.name === m.provider)?.capabilities.continue_reply && !data?.agent_mode && !m.pivot
                ? (id) => void stream.continueReply(chatId, id)
                : undefined
            }
            onEdit={(id, content) => void stream.edit(chatId, id, content)}
            onEditImage={
              imageReady
                ? (attachmentId, change) => {
                    setAtBottom(true);
                    setDrawingFor(chatId);
                    makeImage.mutate({ prompt: change, model: imageStatus?.models[0] ?? "sd15", edit_of: attachmentId });
                  }
                : undefined
            }
            onSwitchVersion={(id) => activate.mutate(id)}
            onChooseModel={chooseModel}
            onReadAloud={(text) => void useVoice.getState().speak(text)}
            onRate={(id, rating) => rate.mutate({ id, rating })}
            onPin={(id, pinned) => pin.mutate({ id, pinned })}
            onAnswerWith={{ models: otherModels, answer: (id, provider, model) => void stream.regenerate(chatId, id, { provider, model }) }}
            onCorrect={(id, draft) => saveCorrection.mutateAsync({ message_id: id, ...draft })}
            onBranch={(id) => branch.mutate(id, { onSuccess: (c) => openChat(c.id) })}
            notes={noteTargets}
            onAddToAI={
              chatAI
                ? {
                    name: chatAI.name,
                    add: (id) => {
                      const reply = messages.find((x) => x.id === id);
                      const question = messages.find((x) => x.id === reply?.parent_id);
                      if (!reply || !question) return Promise.reject(new Error("no question"));
                      const answer = reply.correction?.corrected_answer || reply.content;
                      return addRecord.mutateAsync({
                        id: chatAI.id,
                        messages: [
                          { role: "user", content: question.content },
                          { role: "assistant", content: answer },
                        ],
                        source_kind: "human",
                        file: "manual.jsonl",
                      });
                    },
                  }
                : undefined
            }
          />
          {m.id === messages.at(-1)?.id && !busy && data?.kind === "chat" && (
            <Followups message={m} disabled={busy} onAsk={(q) => send(q)} />
          )}
          {data?.summary && m.id === data.summary_upto_id && <SummaryDivider summary={data.summary} />}
          </div>
        ))}
        {streamingHere && stream.translating && (
          <Pill tone="warn" className="self-start" role="status">
            {t(stream.translating === "question" ? "pivot.translatingQuestion" : "pivot.translatingAnswer")}
          </Pill>
        )}
        {autoDrawn && drawingHere && !makeImage.isPending && (
          <ErrorBanner
            tone="info"
            actions={
              <>
                <Button
                  size="sm"
                  onClick={() => {
                    const text = autoDrawn;
                    setAutoDrawn(null);
                    if (chatId) void stream.send(chatId, text, "text", [], false);
                  }}
                >
                  {t("images.answerInstead")}
                </Button>
                <Button size="sm" onClick={() => setAutoDrawn(null)}>
                  {t("common.dismiss")}
                </Button>
              </>
            }
          >
            {t("images.autoDrawn")}
          </ErrorBanner>
        )}
        {drawHint && (
          <ErrorBanner
            tone="info"
            actions={
              <>
                <Button size="sm" onClick={() => openSettings("system")}>
                  {t("images.openSetup")}
                </Button>
                <Button size="sm" onClick={() => setDrawHint(false)}>
                  {t("common.dismiss")}
                </Button>
              </>
            }
          >
            {t("images.notReadyHint")}
          </ErrorBanner>
        )}
        {makeImage.isPending && drawingHere && (
          <Pill tone="warn" className="self-start" role="status">
            {t("images.drawing")}
          </Pill>
        )}
        {makeImage.isError && drawingHere && (
          <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {errorMessage(t, makeImage.error)}
          </p>
        )}
        {streamingHere && stream.researching && (
          <Pill tone="warn" className="self-start" role="status">
            {stream.researching.step === "plan"
              ? t("web.researchPlan")
              : stream.researching.step === "search"
                ? t("web.researchSearch", { n: stream.researching.n, total: stream.researching.total, query: stream.researching.query })
                : t("web.researchRead", { n: stream.researching.n, total: stream.researching.total, title: stream.researching.title })}
          </Pill>
        )}
        {streamingHere && stream.searchingWeb && (
          <Pill tone="warn" className="self-start" role="status">
            {stream.searchingWeb.query ? t("web.searchingFor", { query: stream.searchingWeb.query }) : t("web.searching")}
          </Pill>
        )}
        {streamingHere && stream.summarizing && (
          <Pill tone="warn" className="self-start" role="status">
            {t("chat.summarizing")}
          </Pill>
        )}
        {!atBottom && messages.length > 0 && (
          <button
            type="button"
            onClick={toBottom}
            aria-label={t("chat.toBottom")}
            title={t("chat.toBottom")}
            className="sticky bottom-1 z-10 mt-auto inline-flex size-9 shrink-0 items-center justify-center self-center rounded-full border border-line bg-panel text-mute shadow-md hover:text-ink"
          >
            <ArrowDown aria-hidden className="size-4" />
          </button>
        )}
      </div>

      <div
        className={`mx-auto w-full max-w-[960px] grid gap-2 px-[18px] pt-1 pb-4 ${dragging ? "rounded-3xl bg-acc-soft" : ""}`}
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          setDragging(false);
          files.add(e.dataTransfer.files);
        }}
      >
        {stream.startError && (
          <ErrorBanner
            actions={
              <Button size="sm" onClick={stream.clearError}>
                {t("common.dismiss")}
              </Button>
            }
          >
            {errorMessage(t, stream.startError)}
          </ErrorBanner>
        )}
        {data?.temporary && (
          <p role="status" className="rounded-md border border-line px-2.5 py-1.5 text-[12.5px] text-mute wrap-anywhere">
            {t("chat.temporaryNotice")}
          </p>
        )}
        <VoiceBanner />
        <PendingChips files={files.files} onRemove={files.remove} onEdit={files.editPasted} />
        {imagesBlocked && (
          <p role="alert" className="text-[12.5px] text-warn wrap-anywhere">
            {t("attach.noVision", { model: data?.model ?? "" })}
          </p>
        )}
        {/* One bar: + (files and options), the text, Think, mic, send. The text is
            one line high and grows with Shift+Enter lines up to COMPOSER_MAX_PX. */}
        <div ref={pickerBox} className="relative">
          {pickerOpen && (
            <PromptPicker items={pickerItems} total={savedPrompts.length + skills.length} active={pickerActive} onPick={pickPrompt} onClose={closePicker} />
          )}
          <div className="flex items-end gap-1 rounded-3xl border border-line bg-panel px-2.5 py-2 shadow-pop focus-within:border-acc">
            {data && (
              <ComposerMenu
                chat={data}
                onFiles={files.add}
                onPrompts={() => {
                  setPromptsOpen(true);
                  // the list's keys (Up/Down/Enter/Esc) work from the message box
                  requestAnimationFrame(() => composer.current?.focus());
                }}
                research={research}
                onResearch={setResearch}
                imageMode={imageStatus?.engine && imageStatus.models.length ? imageMode : null}
                onImageMode={setImageMode}
              />
            )}
            <Textarea
              ref={composer}
              rows={1}
              // no frame of its own: the rounded bar around it is the frame
              className="h-9 min-w-0 flex-1 self-center border-0 bg-transparent px-1 py-2 text-[15px] leading-5 outline-none"
              aria-label={t("composer.label")}
              // a phone has no Enter / Shift+Enter: the short text fits on one line
              placeholder={t(narrow ? "composer.placeholderShort" : "composer.placeholder")}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!e.target.value) setFromVoice(false);
              }}
              onPaste={(e) => {
                // Ctrl+V of a screenshot or copied files attaches them, like 📎 or dropping
                const pasted = chatId ? pastedFiles(e.clipboardData) : [];
                if (pasted.length) {
                  e.preventDefault();
                  files.add(pasted);
                  return;
                }
                // long text becomes a "Pasted" card (sent as a .txt file) instead of filling the box
                const text = e.clipboardData.getData("text/plain");
                if (chatId && isLongPaste(text)) {
                  e.preventDefault();
                  files.addPasted(text);
                }
              }}
              onKeyDown={(e) => {
                // while the prompt list is open these keys move in it
                const move = pickerOpen && !e.nativeEvent.isComposing ? pickerKey(e.key, pickerActive, pickerItems.length) : null;
                if (move !== null) {
                  e.preventDefault();
                  if (move === "pick") pickPrompt(pickerItems[pickerActive]);
                  else if (move === "close") closePicker();
                  else setPicker({ query: slash ?? "", active: move });
                  return;
                }
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            {data && <ThinkButton chat={data} />}
            <MicButton onTranscript={onTranscript} className="border-0" />
            {streamingHere ? (
              // in the send button's place: a square stop icon
              <Button
                className="size-9 shrink-0 p-0"
                aria-label={t("message.stop")}
                title={t("message.stop")}
                onClick={() => void stream.stop()}
              >
                <Square aria-hidden className="size-4" fill="currentColor" />
              </Button>
            ) : !draft.trim() && !files.files.length ? (
              // empty box: start a voice conversation; typing brings Send back
              <VoiceModeButton disabled={busy} />
            ) : (
              <Button
                className="size-9 shrink-0 p-0"
                variant="primary"
                aria-label={t("composer.send")}
                title={t("composer.send")}
                onClick={() => send()}
                disabled={busy || !draft.trim() || files.uploading || imagesBlocked}
              >
                <ArrowUp aria-hidden className="size-5" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Shown after the last message folded into the chat's summary: the model now gets the summary
 * instead of the messages above. */
function SummaryDivider({ summary }: { summary: string }) {
  const { t } = useTranslation();
  return (
    <details className="mt-4 rounded-md border border-dashed border-line px-3 py-2 text-[12.5px] text-mute">
      <summary className="cursor-pointer">{t("chat.summaryDivider")}</summary>
      <div className="mt-1.5 whitespace-pre-wrap text-ink wrap-anywhere">{summary}</div>
    </details>
  );
}
