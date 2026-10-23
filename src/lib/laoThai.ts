// Lao and Thai write many of the same words (ສະບາຍດີ / สบายดี). The speech model listening for the
// wake phrase often writes Lao speech in Thai letters, so phrases are compared by their sounds:
// both scripts become one plain key. Tone marks and the short "a" (written in Lao, often left out
// in Thai) are dropped; letters for the same sound share a key (Lao ລ is often Thai ร).

const SOUNDS: [string, string][] = [
  // Lao consonants
  ["ກ", "k"], ["ຂ", "K"], ["ຄ", "K"], ["ງ", "N"], ["ຈ", "c"], ["ສ", "s"], ["ຊ", "s"], ["ຍ", "y"], ["ຢ", "y"],
  ["ດ", "d"], ["ຕ", "t"], ["ຖ", "T"], ["ທ", "T"], ["ນ", "n"], ["ໜ", "n"], ["ບ", "b"], ["ປ", "p"], ["ຜ", "P"],
  ["ພ", "P"], ["ຝ", "f"], ["ຟ", "f"], ["ມ", "m"], ["ໝ", "m"], ["ຣ", "l"], ["ລ", "l"], ["ຼ", "l"], ["ວ", "w"],
  ["ຫ", "h"], ["ຮ", "h"], ["ອ", "o"],
  // Thai consonants
  ["ก", "k"], ["ข", "K"], ["ฃ", "K"], ["ค", "K"], ["ฅ", "K"], ["ฆ", "K"], ["ง", "N"], ["จ", "c"], ["ฉ", "s"],
  ["ช", "s"], ["ซ", "s"], ["ฌ", "s"], ["ศ", "s"], ["ษ", "s"], ["ส", "s"], ["ญ", "y"], ["ย", "y"], ["ฎ", "d"],
  ["ด", "d"], ["ฏ", "t"], ["ต", "t"], ["ฐ", "T"], ["ฑ", "T"], ["ฒ", "T"], ["ถ", "T"], ["ท", "T"], ["ธ", "T"],
  ["ณ", "n"], ["น", "n"], ["บ", "b"], ["ป", "p"], ["ผ", "P"], ["พ", "P"], ["ภ", "P"], ["ฝ", "f"], ["ฟ", "f"],
  ["ม", "m"], ["ร", "l"], ["ล", "l"], ["ฬ", "l"], ["ว", "w"], ["ห", "h"], ["ฮ", "h"], ["อ", "o"],
  // vowels (both scripts), by sound
  ["ິ", "i"], ["ີ", "i"], ["ิ", "i"], ["ี", "i"], ["ຶ", "U"], ["ື", "U"], ["ึ", "U"], ["ื", "U"],
  ["ຸ", "u"], ["ູ", "u"], ["ุ", "u"], ["ู", "u"], ["ເ", "e"], ["เ", "e"], ["ແ", "E"], ["แ", "E"],
  ["ໂ", "O"], ["โ", "O"], ["ົ", "O"], ["ໃ", "I"], ["ໄ", "I"], ["ใ", "I"], ["ไ", "I"], ["ຳ", "M"], ["ำ", "M"],
];
const KEY = new Map(SOUNDS);
// dropped: the "a" vowels (Lao ະ ັ າ, Thai ะ ั า), tone marks (Lao ່ ້ ໊ ໋, Thai ่ ้ ๊ ๋) and other marks
// (Lao ໍ ຯ, Thai ็ ์ ๆ), written as code points so none can be mistyped
const DROP = new Set([0xeb0, 0xeb1, 0xeb2, 0xec8, 0xec9, 0xeca, 0xecb, 0xecd, 0xeaf, 0xe30, 0xe31, 0xe32, 0xe47, 0xe48, 0xe49, 0xe4a, 0xe4b, 0xe4c, 0xe46]);

/** Whether the text has Lao or Thai letters. */
export const hasLaoThai = (text: string) => /[฀-໿]/u.test(text);

/** The sound key of Lao or Thai text; other letters stay as they are (lower case), spaces go. */
export function soundKey(text: string): string {
  let out = "";
  for (const ch of text.normalize("NFC").toLowerCase()) {
    if (DROP.has(ch.codePointAt(0)!) || /\s/u.test(ch) || /[\p{P}\p{S}]/u.test(ch)) continue;
    out += KEY.get(ch) ?? ch;
  }
  return out;
}
