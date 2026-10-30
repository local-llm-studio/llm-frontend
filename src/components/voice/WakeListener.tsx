// The wake phrase (rule V-1): while the app runs and the setting is on, short
// utterances are transcribed on this PC and dropped unless they start with the phrase ("Hey" by
// default). Then the window comes to the front, the app greets in the chosen voice language and a
// voice conversation starts in a small box in the corner (VoiceBubble), on whatever page is open,
// in its own "Voice chat". Off by default; off stays off after a restart. Nothing else is saved.
import { useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useSettings } from "@/api/settings";
import { useStream } from "@/stores/stream";
import { useVoice } from "@/stores/voice";
import { ensureVoiceChat } from "./VoiceBubble";

/** How the speech model may write the English "hey" in Thai or Lao script. */
const HEY_SPELLINGS = ["hey", "hay", "hei", "hi", "hai", "เฮ้", "เฮ", "เฮย์", "เฮย", "ไฮ", "ເຮ້", "ເຮ", "ເຮີ", "ໄຮ"];
// "hi" and its spellings: a greeting heard in any talk, so only the loose setting counts them
const LOOSE_ONLY = new Set(["hi", "hai", "ไฮ", "ໄຮ"]);
const STRICT_EXTRA = 15; // strict: no more than this many characters said after the phrase

/** How readily the phrase wakes the app (Settings > Voice). */
export type WakeSensitivity = "loose" | "normal" | "strict";

const LATIN = /^[a-z]/;
const WAKE_LOG_KEY = "wakeLog";
const WAKE_LOG_MAX = 30;

/** What the wake listener heard and whether it woke the app, newest first (kept in this browser). */
export interface WakeEvent {
  at: number;
  text: string;
  woke: boolean;
}

export function readWakeLog(): WakeEvent[] {
  try {
    const v = JSON.parse(localStorage.getItem(WAKE_LOG_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function logWake(text: string, woke: boolean) {
  try {
    const next = [{ at: Date.now(), text: text.slice(0, 80), woke }, ...readWakeLog()].slice(0, WAKE_LOG_MAX);
    localStorage.setItem(WAKE_LOG_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event("wakelog"));
  } catch {
    // not kept (no storage): the status bar still shows what was heard
  }
}

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\p{P}\p{S}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Whether a transcript starts with the wake phrase (also when "hey" came out in Thai or Lao).
 * A Latin first word must be a whole word ("history" is not "hi"); Thai and Lao are written
 * without spaces, so there it is the start of the text. */
export function wakeMatch(transcript: string, phrase: string, sensitivity: WakeSensitivity = "normal"): boolean {
  const said = normalize(transcript);
  const want = normalize(phrase);
  if (!said || !want) return false;
  const [first, ...rest] = want.split(" ");
  const tail = rest.join(" ");
  const firsts = (first === "hey" ? HEY_SPELLINGS : [first]).filter((f) => sensitivity === "loose" || !LOOSE_ONLY.has(f));
  return firsts.some((f) => {
    if (LATIN.test(f) ? said.split(" ")[0] !== f : !said.startsWith(f)) return false;
    const after = said.slice(f.length).trim();
    if (tail && !after.startsWith(tail)) return false;
    // strict: the phrase on its own (or nearly), not a sentence that happens to start with it
    return sensitivity !== "strict" || after.length - tail.length <= STRICT_EXTRA;
  });
}

/** The greeting in the voice language (the app's language when it is "auto"). */
export function greeting(voiceLang: string | undefined, uiLang: string | undefined): string {
  const lang = voiceLang && voiceLang !== "auto" ? voiceLang : uiLang;
  return lang === "lo" ? "ສະບາຍດີ" : lang === "th" ? "สวัสดี" : "Hello";
}

export function WakeListener() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const values = useSettings().data?.values;
  const { mic, conversation } = useVoice();
  const on = values?.["voice.wake_word"] === true;
  const phrase = values?.["voice.wake_phrase"] || "Hey";
  // hands-free mode keeps the mic itself; wake listening would fight it
  const handsFree = values?.["voice.mic_mode"] === "always";
  const failed = useRef(false); // the mic or the speech model failed: wait for the switch to change
  const listening = useRef(false); // wake listening was started (so a stop with an error is ours)
  const live = useRef({ phrase, values, t });
  useEffect(() => {
    live.current = { phrase, values, t };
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
      // the page you are on stays open: the conversation goes into its own chat
      const vals = live.current.values;
      const chatId = await ensureVoiceChat(vals?.["voice.wake_chat"] || undefined, live.current.t("voiceMode.chatTitle"), qc);
      if (!chatId) return;
      useVoice.setState({ voiceChatId: chatId });
      v.startConversation("bubble");
      // hold the mic until the greeting is spoken: starting to listen stops any speech
      useVoice.setState({ handsFreeStopped: true });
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
          const sensitivity = (live.current.values?.["voice.wake_sensitivity"] as WakeSensitivity | undefined) ?? "normal";
          const woke = wakeMatch(text, live.current.phrase, sensitivity);
          logWake(text, woke); // what woke the app (or nearly), to look at later in Settings > Voice
          if (woke) {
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
