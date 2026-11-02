// Look (rule V-2): show the camera and/or share a screen and ask about it, by text
// or voice. Both can be on: one is shown big, the other small under it (a click swaps them).
// Each question sends one picture of that moment to the chat model on this PC (it must be able to
// see images): the big one, with the small one in its bottom-right corner when both are on. The
// camera and the screen each start only on a click and show that they are on. They, the live talk
// and the chat keep going on other pages (a bar in the corner says so, with Stop), and stop when
// the app closes. The questions go to a temporary chat
// ("Keep in chats" turns it into a normal one); nothing is recorded in the background.
import { ArrowLeftRight, ArrowUp, AudioLines, Camera, Eye, Lock, Monitor, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { attachmentUrl } from "@/api/attachments";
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
const other = (kind: Source): Source => (kind === "camera" ? "screen" : "camera");
const MAX_WIDTH = 1280; // frames are made smaller: enough for reading text, quick for the model

const INSET = 0.3; // the small picture's width in the sent frame, as on screen

/** The frame on screen now, as a JPEG file (null when the video has no picture yet). With `inset`
 * (the small picture), it is drawn into the bottom-right corner so the model sees both at once. */
export async function captureFrame(video: HTMLVideoElement, inset?: HTMLVideoElement | null): Promise<File | null> {
  if (!video.videoWidth) return null;
  const scale = Math.min(1, MAX_WIDTH / video.videoWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const ctx = canvas.getContext("2d");
  ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
  if (ctx && inset?.videoWidth) {
    const w = Math.round(canvas.width * INSET);
    const h = Math.round((w * inset.videoHeight) / inset.videoWidth);
    const pad = Math.round(canvas.width * 0.015);
    const x = canvas.width - w - pad;
    const y = canvas.height - h - pad;
    ctx.fillStyle = "#ffffff"; // a white edge: where one picture ends and the other begins
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.drawImage(inset, x, y, w, h);
  }
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  return blob ? new File([blob], `look-${Date.now()}.jpg`, { type: "image/jpeg" }) : null;
}

/** Kept mounted once opened: `active` is false while another page is shown. */
export function LookPage({ active = true }: { active?: boolean }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  // one stream per source, shown in two fixed videos: the big one (sent with a question) and the
  // small one under it; `main` is the source wanted big
  const bigVideo = useRef<HTMLVideoElement>(null);
  const smallVideo = useRef<HTMLVideoElement>(null);
  const media = useRef<Record<Source, MediaStream | null>>({ camera: null, screen: null });
  const [on, setOn] = useState<Record<Source, boolean>>({ camera: false, screen: false });
  const [main, setMain] = useState<Source>("screen");
  const source = on.camera || on.screen; // something is on: questions can be asked
  const big: Source = on[main] ? main : other(main);
  const small = other(big);
  // each video shows the stream of its source (or nothing); re-attached when they swap
  useEffect(() => {
    for (const [ref, kind] of [[bigVideo, big], [smallVideo, small]] as const) {
      const v = ref.current;
      const want = on[kind] ? media.current[kind] : null;
      if (!v || v.srcObject === want) continue;
      v.srcObject = want;
      if (want) void v.play().catch(() => {});
    }
  }, [big, small, on]);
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
  const stopOne = (kind: Source) => {
    media.current[kind]?.getTracks().forEach((track) => track.stop());
    media.current[kind] = null;
    if (!media.current[other(kind)]) endTalk(); // nothing left to look at
    setOn((o) => ({ ...o, [kind]: false }));
  };
  const stop = () => {
    endTalk();
    stopOne("camera");
    stopOne("screen");
  };
  // closing the app stops the camera, the screen share and the live talk
  useEffect(
    () => () => {
      for (const m of Object.values(media.current)) m?.getTracks().forEach((track) => track.stop());
      const v = useVoice.getState();
      useVoice.setState({ speakReplies: false });
      if (v.mode === "always") v.stopMic();
    },
    [],
  );

  /** A source's button: starts it (a screen goes big, a camera goes small while a screen is on), or stops it. */
  const start = async (kind: Source) => {
    setError(null);
    if (on[kind]) return stopOne(kind);
    try {
      const got =
        kind === "camera"
          ? await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 } }, audio: false })
          : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      media.current[kind] = got;
      // the browser's own "Stop sharing" button ends it too
      got.getVideoTracks()[0]?.addEventListener("ended", () => stopOne(kind));
      if (kind === "screen" || !on[other(kind)]) setMain(kind);
      setOn((o) => ({ ...o, [kind]: true }));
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
    const shown = bigVideo.current;
    if (!q || !shown || !on[big] || streamingHere) return;
    setError(null);
    try {
      const frame = await captureFrame(shown, on[small] ? smallVideo.current : null);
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
  const list = useRef<HTMLDivElement>(null);
  const lastText = messages.at(-1)?.content ?? "";
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, lastText, active]);

  // the two sources: big buttons in the empty frame, on/off buttons in the bar under a running picture
  const sources = (large: boolean) => (
    <>
      <Button
        size={large ? undefined : "sm"}
        variant={on.camera || large ? "primary" : "default"}
        className={large ? "px-4 py-2" : undefined}
        aria-pressed={large ? undefined : on.camera}
        onClick={() => void start("camera")}
      >
        <Camera aria-hidden className="size-4" />
        {t("look.camera")}
      </Button>
      <Button
        size={large ? undefined : "sm"}
        variant={on.screen ? "primary" : "default"}
        className={large ? "px-4 py-2" : undefined}
        aria-pressed={large ? undefined : on.screen}
        onClick={() => void start("screen")}
      >
        <Monitor aria-hidden className="size-4" />
        {t("look.screen")}
      </Button>
    </>
  );
  const label = (k: Source) => t(k === "camera" ? "look.cameraOn" : "look.screenOn");
  const onBadge = (k: Source) => (
    <span role="status" className="flex items-center gap-1.5 rounded-full bg-rec px-2.5 py-0.5 text-xs font-semibold text-white">
      <span aria-hidden className="size-2 rounded-full bg-white motion-safe:animate-pulse" />
      {label(k)}
    </span>
  );
  return (
    <>
    {!active && source && (
      // on another page: what is still on, a way back, and Stop
      <div role="status" className="fixed right-4 bottom-10 z-40 flex flex-wrap items-center gap-2 rounded-full border border-line bg-panel py-1.5 ps-2 pe-1.5 shadow-pop">
        {(["camera", "screen"] as const).filter((k) => on[k]).map((k) => <span key={k}>{onBadge(k)}</span>)}
        {talking && <span className="text-xs font-semibold text-acc">{t("look.talkOn")}</span>}
        <Button size="sm" onClick={() => useUi.getState().setPage("look")}>
          <Eye aria-hidden className="size-4" />
          {t("look.back")}
        </Button>
        <Button size="sm" variant="danger" onClick={stop}>
          <Square aria-hidden className="size-4" />
          {t("look.stop")}
        </Button>
      </div>
    )}
    <section className={cn("flex min-h-0 min-w-0 flex-1 flex-col", !active && "hidden")}>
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
          <video ref={bigVideo} muted playsInline className={cn("aspect-video w-full object-contain", !on[big] && "invisible")} />
          {on[big] ? (
            <div className="absolute top-3 left-3">{onBadge(big)}</div>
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
        {/* under the picture: the small one (a click shows it big), and one box with ways to ask
            (a click puts the question in the box) and how it works */}
        <div className="grid items-start gap-3 min-[900px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
          <div className="relative overflow-hidden rounded-xl border border-line bg-black shadow-card">
            <video ref={smallVideo} muted playsInline className={cn("aspect-video w-full object-cover", !on[small] && "invisible")} />
            {on[small] ? (
              <button
                type="button"
                aria-label={t("look.swap")}
                title={t("look.swap")}
                className="group absolute inset-0 outline-none focus-visible:ring-2 focus-visible:ring-acc focus-visible:ring-inset"
                onClick={() => setMain(small)}
              >
                <span className="absolute top-2 left-2">{onBadge(small)}</span>
                <span className="absolute top-2 right-2 grid size-8 place-items-center rounded-full bg-black/60 text-white opacity-80 group-hover:opacity-100">
                  <ArrowLeftRight aria-hidden className="size-4" />
                </span>
              </button>
            ) : (
              // empty: says which button above shows the other source here
              <div className="absolute inset-0 grid place-content-center justify-items-center gap-2 p-3 text-center">
                <span aria-hidden className="grid size-10 place-items-center rounded-full bg-white/10 text-white/70">
                  {small === "camera" ? <Camera className="size-5" /> : <Monitor className="size-5" />}
                </span>
                <span className="text-[12px] text-white/60">{t(small === "camera" ? "look.smallCamera" : "look.smallScreen")}</span>
              </div>
            )}
          </div>
          <div className="grid content-start gap-3 rounded-xl border border-line bg-panel p-3.5 shadow-card">
            <div className="grid gap-2">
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
            <div className="grid gap-2 border-t border-line pt-3">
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
        <div ref={list} className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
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
        <ol aria-label={t("look.answers")} className="grid gap-4">
          {messages.map((m) =>
            m.role === "user" ? (
              // the question, with the picture it was asked about
              <li key={m.id} className="grid max-w-[85%] justify-items-end gap-1.5 justify-self-end">
                {m.attachments
                  ?.filter((a) => a.kind === "image")
                  .map((a) => (
                    <img key={a.id} src={attachmentUrl(a.id)} alt={t("look.sentPicture")} className="max-h-28 rounded-xl border border-line object-cover shadow-card" />
                  ))}
                <span className="rounded-2xl rounded-br-md bg-acc px-3.5 py-2 text-[13.5px] text-acc-ink wrap-anywhere">{m.content}</span>
              </li>
            ) : (
              <li key={m.id} className="flex items-start gap-2.5">
                <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-full bg-acc-soft text-acc">
                  <Eye className="size-4" />
                </span>
                <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-panel-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed">
                  {m.content ? (
                    <Markdown text={m.content} />
                  ) : (
                    <span aria-label={t("look.talkAnswering")} className="flex gap-1 py-1.5">
                      {[0, 1, 2].map((i) => (
                        <span key={i} className="size-1.5 rounded-full bg-mute motion-safe:animate-bounce" style={{ animationDelay: `${i * 150}ms` }} />
                      ))}
                    </span>
                  )}
                </div>
              </li>
            ),
          )}
        </ol>
        {messages.length === 0 && (
          <div className="m-auto grid max-w-xs justify-items-center gap-3 text-center">
            <span aria-hidden className="grid size-12 place-items-center rounded-full bg-acc-soft text-acc">
              <Eye className="size-6" />
            </span>
            <p className="text-[12.5px] text-mute wrap-anywhere">{t(source ? "look.askPlaceholder" : "look.startFirst")}</p>
          </div>
        )}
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
    </>
  );
}
