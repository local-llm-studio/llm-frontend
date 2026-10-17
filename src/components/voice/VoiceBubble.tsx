// A voice conversation in a small box in the corner (Phase 13): the wake phrase starts it on any
// page, without leaving that page. It talks in one dedicated chat, "Voice chat" (made on first
// use and remembered in the setting voice.wake_chat), so it never mixes with the chat you have
// open. "Open in chat" shows that chat.
import { MessageSquare, Mic, MicOff, X } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { QueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useSettings } from "@/api/settings";
import type { ChatDetail } from "@/api/types";
import { cn } from "@/lib/utils";
import { useStream } from "@/stores/stream";
import { useUi } from "@/stores/ui";
import { useVoice } from "@/stores/voice";
import { conversationStatus } from "./VoiceConversation";

/** The dedicated voice chat: the remembered one (voice.wake_chat) if it still exists, else a new one. */
export async function ensureVoiceChat(known: string | undefined, title: string, queryClient: QueryClient): Promise<string | null> {
  if (known) {
    const ok = await api<ChatDetail>(`/api/chats/${known}`).then(
      () => true,
      () => false,
    );
    if (ok) return known;
  }
  const chat = await api<ChatDetail>("/api/chats", { method: "POST" }).catch(() => null);
  if (!chat?.id) return null;
  await api(`/api/chats/${chat.id}`, { method: "PATCH", body: JSON.stringify({ title }) }).catch(() => null);
  await api("/api/settings", { method: "PATCH", body: JSON.stringify({ "voice.wake_chat": chat.id }) }).catch(() => null);
  void queryClient.invalidateQueries({ queryKey: ["settings"] });
  void queryClient.invalidateQueries({ queryKey: ["chats"] });
  return chat.id;
}

export function VoiceBubble() {
  const { t } = useTranslation();
  const values = useSettings().data?.values;
  const v = useVoice();
  const busy = useStream((s) => s.controller !== null);
  const streamChat = useStream((s) => s.chatId);
  const said = useStream((s) => s.userMessage?.content);
  const reply = useStream((s) => s.assistant?.content);
  const on = v.conversation && v.conversationView === "bubble" && !!v.voiceChatId;

  // the bubble keeps its own mic: hands-free in the voice chat, whatever page is open
  useEffect(() => {
    // (after the settings load: the voice language is one of them)
    if (!on || !values || v.mic !== "idle" || v.handsFreeStopped) return;
    void v.toggleMic({
      mode: "always",
      lang: values["voice.language"] ?? "auto",
      sensitivity: values["voice.mic_sensitivity"] ?? "medium",
      onText: (text) => {
        const id = useVoice.getState().voiceChatId;
        if (id && !useStream.getState().controller) void useStream.getState().send(id, text, "voice");
      },
      isBusy: () => useStream.getState().controller !== null,
      idleMinutes: values["voice.handsfree_idle_minutes"] ?? 10,
      bargeIn: values["voice.barge_in"] ?? false,
    });
  }, [on, v, values]);

  // nobody spoke for a while: close the box, so the wake phrase listens again
  useEffect(() => {
    if (on && v.idleStopped !== null) v.endConversation();
  }, [on, v]);

  if (!on) return null;
  const mine = streamChat === v.voiceChatId;
  const status = conversationStatus({
    mic: v.mic,
    speaking: v.speaking,
    needsGesture: v.needsGesture,
    handsFreeStopped: v.handsFreeStopped,
    busy: busy && mine,
  });
  const muted = status === "muted";
  const level = status === "hearing" || status === "listening" ? Math.min(1, Math.sqrt(v.micLevel / Math.max(v.micThreshold * 4, 0.02))) : 0;

  return (
    <div
      role="dialog"
      aria-label={t("voiceMode.title")}
      className="fixed right-5 bottom-12 z-50 grid w-[min(320px,calc(100vw-2.5rem))] gap-2 rounded-2xl border border-line bg-panel p-3 shadow-2xl"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "size-10 shrink-0 rounded-full bg-gradient-to-br from-acc to-acc/40 transition-transform duration-100",
            (status === "speaking" || status === "thinking" || status === "transcribing") && "motion-safe:animate-pulse",
            muted && "opacity-40 grayscale",
          )}
          style={{ transform: `scale(${1 + level * 0.3})` }}
        />
        <p role="status" aria-live="polite" className="min-w-0 flex-1 font-semibold">
          {t(`voiceMode.status.${status}`)}
        </p>
        <button
          type="button"
          aria-pressed={muted}
          aria-label={t(muted ? "voiceMode.unmute" : "voiceMode.mute")}
          title={t(muted ? "voiceMode.unmute" : "voiceMode.mute")}
          onClick={() => {
            if (muted) useVoice.setState({ handsFreeStopped: false });
            else {
              v.stopMic();
              useVoice.setState({ handsFreeStopped: true });
            }
          }}
          className="inline-flex size-8 items-center justify-center rounded-full border border-line hover:bg-acc-soft"
        >
          {muted ? <MicOff aria-hidden className="size-4" /> : <Mic aria-hidden className="size-4" />}
        </button>
        <button
          type="button"
          aria-label={t("voiceMode.openChat")}
          title={t("voiceMode.openChat")}
          onClick={() => v.voiceChatId && useUi.getState().selectChat(v.voiceChatId)}
          className="inline-flex size-8 items-center justify-center rounded-full border border-line hover:bg-acc-soft"
        >
          <MessageSquare aria-hidden className="size-4" />
        </button>
        <button
          type="button"
          aria-label={t("voiceMode.end")}
          title={t("voiceMode.end")}
          onClick={v.endConversation}
          className="inline-flex size-8 items-center justify-center rounded-full bg-rec text-white hover:opacity-90"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      {v.unclearAt && (status === "listening" || status === "hearing") && (
        <p className="text-xs text-warn wrap-anywhere">{t("voiceMode.unclear")}</p>
      )}
      {mine && (said || reply) && (
        <div className="grid gap-0.5 text-xs text-mute">
          {said && <p className="line-clamp-1 wrap-anywhere">{t("voiceMode.you", { text: said })}</p>}
          {reply && <p className="line-clamp-3 wrap-anywhere">{reply}</p>}
        </div>
      )}
    </div>
  );
}
