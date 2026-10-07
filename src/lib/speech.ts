// Helpers for reading replies aloud.

export type SpeechLang = "lo" | "th" | "en";

/** Language of a reply by script: Lao U+0E80–0EFF, Thai U+0E00–0E7F, otherwise English. */
export function detectLang(text: string): SpeechLang {
  let lo = 0;
  let th = 0;
  for (const ch of text) {
    const c = ch.codePointAt(0) ?? 0;
    if (c >= 0x0e80 && c <= 0x0eff) lo++;
    else if (c >= 0x0e00 && c <= 0x0e7f) th++;
  }
  if (lo === 0 && th === 0) return "en";
  return lo > th ? "lo" : "th";
}

/** Markdown to plain text for speech: drops code blocks, link targets and formatting marks. */
export function stripMarkdown(md: string): string {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, "")
    .replace(/[*_~|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** A voice for the language, preferring ones installed on this PC (localService). */
export function pickVoice(voices: SpeechSynthesisVoice[], lang: SpeechLang): SpeechSynthesisVoice | null {
  const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(lang));
  return matching.find((v) => v.localService) ?? matching[0] ?? null;
}

export const BCP47: Record<SpeechLang, string> = { lo: "lo-LA", th: "th-TH", en: "en-US" };

/** Text cut at sentence ends or spaces into pieces of at most `limit` characters. */
export function speechChunks(text: string, limit = 180): string[] {
  const words = text.split(/(?<=[.!?…])\s+|\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  for (let w of words) {
    while (w.length > limit) {
      if (cur) out.push(cur);
      cur = "";
      out.push(w.slice(0, limit));
      w = w.slice(limit);
    }
    if (cur && cur.length + 1 + w.length > limit) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}
