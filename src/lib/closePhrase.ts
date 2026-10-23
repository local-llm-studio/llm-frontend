// Ending a voice conversation by voice: saying only "goodbye" says goodbye and ends it, and
// nothing is sent to the AI. One word in one language, so it is never said by accident; only the
// whole utterance counts, so a sentence that merely contains it is still sent as usual.
import { useVoice } from "@/stores/voice";

const CLOSE_PHRASES = [
  "goodbye", "good bye", "good-bye",
  // the same English word as the speech model may write it in Thai or Lao letters
  "กู๊ดบาย", "กู้ดบาย", "กูดบาย", "กุ๊ดบาย", "กู๊ด บาย",
  "ກູດບາຍ", "ກູ໊ດບາຍ", "ກູ້ດບາຍ", "ກູດ ບາຍ",
];

// polite endings that do not change the meaning ("กู๊ดบายครับ", "ກູດບາຍເດີ")
const PARTICLES = /(ครับ|คับ|ค่ะ|คะ|จ้า|จ้ะ|นะ|ຄັບ|ເດີ|ແດ່|ເນາະ)+$/u;

// The speech model writes the English word in Lao or Thai letters in more than one way
// ("ກູດບາຍ", "ກຸດບ່າຍ", "กู๊ดบาย"): tone marks are dropped and a short u counts as a long one.
// (Code points: Lao and Thai tone marks, then Lao and Thai short u to long u.)
const TONES = new Set([0x0ec8, 0x0ec9, 0x0eca, 0x0ecb, 0x0e48, 0x0e49, 0x0e4a, 0x0e4b]);
const LONG: Record<number, string> = { 0x0eb8: String.fromCodePoint(0x0eb9), 0x0e38: String.fromCodePoint(0x0e39) };
const plain = (s: string) =>
  [...s].filter((ch) => !TONES.has(ch.codePointAt(0)!)).map((ch) => LONG[ch.codePointAt(0)!] ?? ch).join("");

const normalize = (s: string) =>
  plain(
    s
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}' ]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(PARTICLES, "")
      .trim(),
  );

const PHRASES = new Set(CLOSE_PHRASES.map(normalize));

/** Whether the whole utterance is a "close the conversation" command. */
export function isClosePhrase(text: string): boolean {
  const said = normalize(text);
  return !!said && PHRASES.has(said);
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
