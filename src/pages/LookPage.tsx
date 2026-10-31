// Look (rule V-2): show the camera or share a screen and ask about it, by text
// or voice. Each question sends the frame on screen at that moment, as a picture, to the chat
// model on this PC (it must be able to see images). The camera or the screen starts only on a
// click, shows that it is on, and stops on leaving the page. The questions go to a temporary chat
// ("Keep in chats" turns it into a normal one); nothing is recorded in the background.
import { ArrowUp, AudioLines, Camera, Eye, Lock, Monitor, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { uploadAttachment, useVision } from "@/api/attachments";
import { useChat, useModels } from "@/api/chats";
import { api, errorMessage } from "@/api/client";
import { useSettings } from "@/api/settings";
import type { ChatDetail, ProviderName } from "@/api/types";
import { Markdown } from "@/components/chat/Markdown";
import { MicButton } from "@/components/voice/VoiceControls";
import { Button } from "@/components/ui/button";
import { Select, Textarea } from "@/components/ui/input";
import { isClosePhrase } from "@/lib/closePhrase";
import { cn } from "@/lib/utils";
import { visibleMessages } from "@/pages/ChatPage";
import { useStream } from "@/stores/stream";
import { useUi } from "@/stores/ui";
import { CONVERSATION_SILENCE_MS, useVoice } from "@/stores/voice";

type Source = "camera" | "screen";
const MAX_WIDTH = 1280; // frames are made smaller: enough for reading text, quick for the model

/** The frame on screen now, as a JPEG file (null when the video has no picture yet). */
export async function captureFrame(video: HTMLVideoElement): Promise<File | null> {
  if (!video.videoWidth) return null;
  const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return blob ? new File([blob], `look-${Date.now()}.jpg`, { type: "image/jpeg" }) : null;
}

export function LookPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const video = useRef<HTMLVideoElement>(null);
  const media = useRef<MediaStream | null>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [chatId, setChatId] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const chat = useChat(chatId).data;
  const models = useModels(chat?.provider ?? null).data;
  const vision = useVision(chatId, chat?.model ?? null).data;
  const stream = useStream();
  const streamingHere = stream.chatId === chatId && !!stream.controller;
  // live talk: hands-free listening, each thing said is asked with the frame, answers read aloud
  const [talking, setTalking] = useState(false);
  const values = useSettings().data?.values;
  const voice = useVoice();

  const endTalk = () => {
    setTalking(false);
    const v = useVoice.getState();
    useVoice.setState({ speakReplies: false });
    if (v.mode === "always") v.stopMic();
    v.stopSpeech();
  };
  const stop = () => {
    endTalk();
    media.current?.getTracks().forEach((track) => track.stop());
    media.current = null;
    if (video.current) video.current.srcObject = null;
    setSource(null);
  };
  // leaving the page stops the camera or the screen share, and the live talk
  useEffect(
    () => () => {
      media.current?.getTracks().forEach((track) => track.stop());
      const v = useVoice.getState();
      useVoice.setState({ speakReplies: false });
      if (v.mode === "always") v.stopMic();
    },
    [],
  );

  const start = async (kind: Source) => {
    setError(null);
    stop();
    try {
      const got =
        kind === "camera"
          ? await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false })
          : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      media.current = got;
      // the browser's own "Stop sharing" button ends it too
      got.getVideoTracks()[0]?.addEventListener("ended", stop);
      if (video.current) {
        video.current.srcObject = got;
        await video.current.play().catch(() => {});
      }
      setSource(kind);
    } catch (e) {
      const name = (e as DOMException)?.name;
      setError(name === "NotAllowedError" ? t("look.denied") : name === "NotFoundError" ? t("look.noCamera") : t("look.failed"));
    }
  };

  /** The Look chat: a temporary one, made on the first question. */
  const ensureChat = async (): Promise<string> => {
    if (chatId) return chatId;
    const made = await api<ChatDetail>("/api/chats", { method: "POST", body: JSON.stringify({ temporary: true }) });
    qc.setQueryData(["chat", made.id], made);
    setChatId(made.id);
    return made.id;
  };

  const ask = async (question: string, by: "text" | "voice") => {
    const q = question.trim();
    if (!q || !video.current || streamingHere) return;
    setError(null);
    try {
      const frame = await captureFrame(video.current);
      if (!frame) return setError(t("look.noPicture"));
      const id = await ensureChat();
      const file = await uploadAttachment(frame);
      setText("");
      await useStream.getState().send(id, q, by, [file.id]);
    } catch (e) {
      setError(errorMessage(t, e));
    }
  };

  // the latest ask() for the mic's callback (it is set up once per listening session)
  const askRef = useRef(ask);
  useEffect(() => {
    askRef.current = ask;
  });
  const { mic, handsFreeStopped } = voice;
  useEffect(() => {
    if (!talking || !source || !values || mic !== "idle" || handsFreeStopped) return;
    void useVoice.getState().toggleMic({
      mode: "always",
      lang: values["voice.language"] ?? "auto",
      sensitivity: values["voice.mic_sensitivity"] ?? "medium",
      onText: (said) => (isClosePhrase(said) ? endTalk() : void askRef.current(said, "voice")),
      isBusy: () => useStream.getState().controller !== null,
      idleMinutes: values["voice.handsfree_idle_minutes"] ?? 10,
      bargeIn: values["voice.barge_in"] ?? true,
      silenceMs: CONVERSATION_SILENCE_MS,
    });
  }, [talking, source, values, mic, handsFreeStopped]);
  // it stopped by itself (nobody spoke for a while, or the mic failed): so does the talk
  useEffect(() => {
    if (!talking) return;
    return useVoice.subscribe((v, before) => {
      if (v.handsFreeStopped && !before.handsFreeStopped) endTalk();
    });
  }, [talking]);

  const toggleTalk = () => {
    if (talking) return endTalk();
    useVoice.setState({ speakReplies: true, handsFreeStopped: false });
    setTalking(true);
  };

  const setModel = async (patch: { provider?: ProviderName; model?: string }) => {
    const id = await ensureChat();
    const updated = await api<ChatDetail>(`/api/chats/${id}`, { method: "PATCH", body: JSON.stringify(patch) });
    qc.setQueryData(["chat", id], updated);
  };

  const keep = async () => {
    if (!chatId) return;
    await api(`/api/chats/${chatId}`, { method: "PATCH", body: JSON.stringify({ keep: true, title: t("look.chatTitle") }) });
    void qc.invalidateQueries({ queryKey: ["chats"] });
    useUi.getState().selectChat(chatId);
  };

  const messages = chat
    ? visibleMessages(chat.messages, streamingHere ? stream.userMessage : null, streamingHere ? stream.assistant : null)
    : [];

  // the two ways to start: big in the empty frame, small in the bar under a running picture
  const sources = (big: boolean) => (
    <>
      <Button size={big ? undefined : "sm"} variant={source === "camera" || big ? "primary" : "default"} className={big ? "px-4 py-2" : undefined} onClick={() => void start("camera")}>
        <Camera aria-hidden className="size-4" />
        {t("look.camera")}
      </Button>
      <Button size={big ? undefined : "sm"} variant={source === "screen" ? "primary" : "default"} className={big ? "px-4 py-2" : undefined} onClick={() => void start("screen")}>
        <Monitor aria-hidden className="size-4" />
        {t("look.screen")}
      </Button>
    </>
  );
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-2.5 border-b border-line bg-panel px-[18px] py-2.5">
        <h1 className="flex items-center gap-2 text-base font-semibold">
          <Eye aria-hidden className="size-5" />
          {t("look.title")}
        </h1>
        <p className="min-w-0 flex-1 text-[12.5px] text-mute wrap-anywhere">{t("look.intro")}</p>
      </header>
      <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(340px,1fr)] lg:overflow-hidden">
      {/* what the model sees */}
      <section className="grid min-h-0 content-start gap-3">
        <div className="relative overflow-hidden rounded-2xl border border-line bg-black shadow-card">
          <video ref={video} muted playsInline className={cn("aspect-video w-full object-contain", !source && "invisible")} />
          {source ? (
            <span role="status" className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-rec px-2.5 py-0.5 text-xs font-semibold text-white">
              <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" />
              {t(source === "camera" ? "look.cameraOn" : "look.screenOn")}
            </span>
          ) : (
            <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 p-6 text-center">
              <span aria-hidden className="grid size-16 place-items-center rounded-full bg-white/10 text-white/80">
                <Eye className="size-8" />
              </span>
              <p className="max-w-md text-sm text-white/75 wrap-anywhere">{t("look.off")}</p>
              <div className="flex flex-wrap justify-center gap-2">{sources(true)}</div>
            </div>
          )}
        </div>
        {source && (
          <div className="flex flex-wrap items-center gap-2">
            {sources(false)}
            <span className="flex-1" />
            <Button size="sm" variant={talking ? "primary" : "default"} aria-pressed={talking} title={t("look.talkHint")} onClick={toggleTalk}>
              <AudioLines aria-hidden className="size-4" />
              {talking ? t("look.talkStop") : t("look.talk")}
            </Button>
            <Button size="sm" variant="danger" onClick={stop}>
              <Square aria-hidden className="size-4" />
              {t("look.stop")}
            </Button>
          </div>
        )}
        {/* under the picture: ways to ask (a click puts the question in the box) and how it works */}
        <div className="grid gap-3 min-[900px]:grid-cols-2">
          <div className="grid content-start gap-2 rounded-xl border border-line bg-panel p-3.5 shadow-card">
            <span className="text-[13px] font-semibold">{t("look.examples.title")}</span>
            <div className="flex flex-wrap gap-2">
              {(["what", "read", "translate", "error"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className="rounded-full border border-line bg-panel-2 px-3 py-1.5 text-[12.5px] hover:border-acc hover:bg-acc-soft"
                  onClick={() => setText(t(`look.examples.${k}`))}
                >
                  {t(`look.examples.${k}`)}
                </button>
              ))}
            </div>
          </div>
          <div className="grid content-start gap-2 rounded-xl border border-line bg-panel p-3.5 shadow-card">
            <span className="text-[13px] font-semibold">{t("look.how.title")}</span>
            <ol className="grid gap-1.5">
              {(["open", "ask", "frame"] as const).map((k, i) => (
                <li key={k} className="flex items-start gap-2 text-[12.5px]">
                  <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-acc-soft text-[11px] font-semibold text-acc">
                    {i + 1}
                  </span>
                  <span className="text-mute wrap-anywhere">{t(`look.how.${k}`)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* the conversation about it */}
      <section className="flex min-h-[420px] flex-col rounded-2xl border border-line bg-panel shadow-card lg:min-h-0">
        <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2.5 text-[12.5px]">
          <label className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="text-mute">{t("look.model")}</span>
            <Select
              className="px-1.5 py-0.5"
              value={chat?.provider ?? "lmstudio"}
              onChange={(e) => void setModel({ provider: e.target.value as ProviderName, model: "" })}
            >
              <option value="lmstudio">LM Studio</option>
              <option value="ollama">Ollama</option>
            </Select>
            <Select className="min-w-0 max-w-56 px-1.5 py-0.5" value={chat?.model ?? ""} onChange={(e) => void setModel({ model: e.target.value })}>
              <option value="">{t("look.pickModel")}</option>
              {(models ?? []).map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </Select>
          </label>
          {chatId && messages.length > 0 && (
            <Button size="sm" onClick={() => void keep()}>
              {t("look.keep")}
            </Button>
          )}
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-3">
        {talking && (
          <p role="status" className="text-[12.5px] text-acc wrap-anywhere">
            {streamingHere ? t("look.talkAnswering") : voice.speaking ? t("look.talkSpeaking") : voice.mic === "transcribing" ? t("look.talkHearing") : t("look.talkListening")}
          </p>
        )}
        {chat?.model && vision && !vision.available && (
          <p role="alert" className="text-[12.5px] text-warn wrap-anywhere">
            {t("look.cannotSee")}
          </p>
        )}
        <ol aria-label={t("look.answers")} className="grid gap-2">
          {messages.map((m) => (
            <li key={m.id} className={cn("rounded-lg px-3 py-2 text-[13.5px]", m.role === "user" ? "justify-self-end bg-acc-soft" : "border border-line")}>
              {m.role === "user" ? m.content : <Markdown text={m.content || "…"} />}
            </li>
          ))}
        </ol>
        {messages.length === 0 && <p className="m-auto max-w-xs text-center text-[12.5px] text-mute wrap-anywhere">{t(source ? "look.askPlaceholder" : "look.startFirst")}</p>}
        </div>
        <div className="grid gap-2 border-t border-line p-3">
        <form
          // one rounded bar like the chat's message box: text, mic and send inside it
          className={cn(
            "flex items-end gap-1 rounded-2xl border border-line bg-panel py-1.5 ps-3 pe-1.5 shadow-sm transition-colors focus-within:border-acc",
            !source && "opacity-70",
          )}
          onSubmit={(e) => {
            e.preventDefault();
            void ask(text, "text");
          }}
        >
          <Textarea
            rows={1}
            value={text}
            placeholder={source ? t("look.askPlaceholder") : t("look.startFirst")}
            disabled={!source}
            aria-label={t("look.ask")}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void ask(text, "text");
              }
            }}
            // no frame of its own: the rounded bar around it is the frame
            className="max-h-40 min-h-9 min-w-0 flex-1 resize-none self-center border-0 bg-transparent px-0 py-2 leading-5 outline-none disabled:cursor-not-allowed"
          />
          {!talking && <MicButton className="rounded-full border-0" onTranscript={(said) => source && void ask(said, "voice")} />}
          <button
            type="submit"
            disabled={!source || !text.trim() || streamingHere}
            aria-label={t("look.ask")}
            title={t("look.ask")}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-acc text-acc-ink transition-opacity hover:opacity-90 disabled:opacity-35"
          >
            <ArrowUp aria-hidden className="size-4.5" />
          </button>
        </form>
        {error && (
          <p role="alert" className="text-[12.5px] text-rec wrap-anywhere">
            {error}
          </p>
        )}
        <p className="flex items-start justify-center gap-1.5 px-2 text-center text-[11.5px] leading-snug text-mute wrap-anywhere">
          <Lock aria-hidden className="mt-0.5 size-3 shrink-0" />
          {t("look.privacy")}
        </p>
        </div>
      </section>
      </div>
    </section>
  );
}
