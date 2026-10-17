// The wake phrase (Phase 13, rule V-1): while the app runs and the setting is on, short
// utterances are transcribed on this PC and dropped unless they start with the phrase ("Hey" by
// default). Then the window comes to the front, the app greets in the chosen voice language and a
// voice conversation starts. Off by default; off stays off after a restart. Nothing is saved.
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { api } from "@/api/client";
import { useSettings } from "@/api/settings";
import type { ChatDetail } from "@/api/types";
import { useStream } from "@/stores/stream";
import { useUi } from "@/stores/ui";
import { useVoice } from "@/stores/voice";

/** How the speech model may write the English "hey" in Thai or Lao script. */
const HEY_SPELLINGS = ["hey", "hay", "hei", "hi", "hai", "เฮ้", "เฮ", "เฮย์", "เฮย", "ไฮ", "ເຮ້", "ເຮ", "ເຮີ", "ໄຮ"];

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Whether a transcript starts with the wake phrase (also when "hey" came out in Thai or Lao). */
export function wakeMatch(transcript: string, phrase: string): boolean {
  const said = normalize(transcript);
  const want = normalize(phrase);
  if (!said || !want) return false;
  const [first, ...rest] = want.split(" ");
  const tail = rest.join(" ");
  const firsts = first === "hey" ? HEY_SPELLINGS : [first];
  return firsts.some((f) => {
    if (!said.startsWith(f)) return false;
    const after = said.slice(f.length).trim();
    return !tail || after.startsWith(tail);
  });
}

/** The greeting in the voice language (the app's language when it is "auto"). */
export function greeting(voiceLang: string | undefined, uiLang: string | undefined): string {
  const lang = voiceLang && voiceLang !== "auto" ? voiceLang : uiLang;
  return lang === "lo" ? "ສະບາຍດີ" : lang === "th" ? "สวัสดี" : "Hello";
}

export function WakeListener() {
  const values = useSettings().data?.values;
  const qc = useQueryClient();
  const { mic, conversation } = useVoice();
  const on = values?.["voice.wake_word"] === true;
  const phrase = values?.["voice.wake_phrase"] || "Hey";
  // hands-free mode keeps the mic itself; wake listening would fight it
  const handsFree = values?.["voice.mic_mode"] === "always";
  const failed = useRef(false); // the mic or the speech model failed: wait for the switch to change
  const listening = useRef(false); // wake listening was started (so a stop with an error is ours)
  const live = useRef({ phrase, values });
  useEffect(() => {
    live.current = { phrase, values };
  });

  useEffect(() => {
    failed.current = false;
  }, [on]);

  useEffect(() => {
    const voice = useVoice.getState();
    if (!on || handsFree) {
      if (voice.mode === "wake") voice.stopMic();
      return;
    }
    if (mic === "idle" && listening.current) {
      listening.current = false;
      // stopped with an error (no microphone, no speech model): do not start again in a loop
      if (voice.error) failed.current = true;
    }
    if (conversation || mic !== "idle" || failed.current) return;
    const wake = async () => {
      const v = useVoice.getState();
      listening.current = false;
      v.stopMic();
      await window.desktop?.show?.().catch(() => false);
      const ui = useUi.getState();
      if (!ui.selectedChatId) {
        // a voice conversation needs a chat: start one
        const chat = await api<ChatDetail>("/api/chats", { method: "POST" }).catch(() => null);
        if (chat) {
          qc.setQueryData(["chat", chat.id], chat);
          void qc.invalidateQueries({ queryKey: ["chats"] });
          ui.selectChat(chat.id);
        }
      } else if (ui.page !== "chat") ui.selectChat(ui.selectedChatId);
      v.startConversation();
      // hold the mic until the greeting is spoken: starting to listen stops any speech
      useVoice.setState({ handsFreeStopped: true });
      const vals = live.current.values;
      await useVoice
        .getState()
        .speak(greeting(vals?.["voice.language"], vals?.["ui.language"]))
        .catch(() => {});
      if (useVoice.getState().conversation) useVoice.setState({ handsFreeStopped: false });
    };
    listening.current = true;
    void voice
      .toggleMic({
        mode: "wake",
        lang: "auto", // a wake phrase may be in any language
        sensitivity: live.current.values?.["voice.mic_sensitivity"] ?? "medium",
        onText: (text) => {
          if (wakeMatch(text, live.current.phrase)) {
            useVoice.setState({ wakeHeard: null });
            void wake();
          } else useVoice.setState({ wakeHeard: { text: text.slice(0, 40), at: Date.now() } });
        },
        isBusy: () => useStream.getState().controller !== null,
        idleMinutes: 0, // runs while the app runs; the switch turns it off
      })
      .then(() => {
        if (useVoice.getState().error && useVoice.getState().mic === "idle") failed.current = true;
      });
  }, [on, handsFree, conversation, mic, qc]);

  return null;
}
