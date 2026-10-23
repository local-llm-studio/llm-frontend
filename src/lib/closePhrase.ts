// Ending a voice conversation by voice (Phase 13): saying only "bye" (or "ลาก่อน", "ພໍແລ້ວ", …)
// says goodbye and ends it, and nothing is sent to the AI. Only the whole utterance counts, so a
// sentence that merely contains "stop" is still sent as usual.
import { hasLaoThai, soundKey } from "@/lib/laoThai";
import { useVoice } from "@/stores/voice";

const CLOSE_PHRASES = [
  // English
  "bye", "bye bye", "goodbye", "good bye", "good-bye", "goodbye goodbye", "ok bye", "okay bye", "stop", "close", "end", "that's all", "thats all", "thank you bye", "thanks bye",
  // Thai
  "ลาก่อน", "บาย", "บายบาย", "บ๊ายบาย", "บ๊ายบ๊าย", "ปิด", "หยุด", "พอแล้ว", "พอ", "เลิกคุย", "จบ", "ขอบคุณ บาย", "ขอบคุณบาย", "บายๆ",
  // "goodbye" / "bye" as the speech model may write them in Thai letters
  "กู๊ดบาย", "กู้ดบาย", "กูดบาย", "กุ๊ดบาย", "กู๊ด บาย", "บ๊าย",
  // Lao
  "ລາກ່ອນ", "ບາຍ", "ບາຍບາຍ", "ປິດ", "ຢຸດ", "ພໍແລ້ວ", "ພໍ", "ເລີກລົມ", "ຈົບ", "ບາຍໆ",
  // "goodbye" in Lao letters
  "ກູດບາຍ", "ກູ໊ດບາຍ", "ກູ້ດບາຍ", "ກູດ ບາຍ",
];

// polite endings that do not change the meaning ("พอแล้วครับ", "ປິດເດີ")
const PARTICLES = /(ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|นะ|ຄັບ|ເດີ|ແດ່|ເນາະ)+$/u;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}' ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(PARTICLES, "")
    .trim();

const PHRASES = new Set(CLOSE_PHRASES.map(normalize));

/** The user's own close phrases (Settings › Voice), a comma list, besides the built-in ones. */
export function ownPhrases(setting: string | undefined): string[] {
  return (setting ?? "").split(",").map((p) => p.trim()).filter(Boolean);
}

/** Whether the whole utterance is a "close the conversation" command: a built-in one, or one of
 * the user's own (`own`, the setting's comma list). */
export function isClosePhrase(text: string, own?: string): boolean {
  const said = normalize(text);
  // own Lao or Thai phrases by their sounds: the speech model may write Lao in Thai letters
  const same = (p: string) => normalize(p) === said || (hasLaoThai(p) && soundKey(normalize(p)) === soundKey(said));
  return !!said && (PHRASES.has(said) || ownPhrases(own).some(same));
}

/** Goodbye in the voice language (the app's language when it is "auto"). */
export function farewell(voiceLang: string | undefined, uiLang: string | undefined): string {
  const lang = voiceLang && voiceLang !== "auto" ? voiceLang : uiLang;
  return lang === "lo" ? "ລາກ່ອນ" : lang === "th" ? "ลาก่อน" : "Goodbye";
}

let leaving = false;

/** Say goodbye, then end the conversation (the mic is held so it does not hear the goodbye).
 * Asked again while the goodbye is spoken (a second press of end): end at once. */
export async function sayGoodbyeAndEnd(goodbye: string): Promise<void> {
  const v = useVoice.getState();
  if (leaving) {
    leaving = false;
    v.endConversation();
    return;
  }
  leaving = true;
  v.stopMic();
  useVoice.setState({ handsFreeStopped: true });
  try {
    await v.speak(goodbye).catch(() => {});
  } finally {
    const wasLeaving = leaving;
    leaving = false;
    if (wasLeaving && useVoice.getState().conversation) useVoice.getState().endConversation();
  }
}
