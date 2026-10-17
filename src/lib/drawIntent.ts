// "Draw a cat" typed as a normal message (Phase 13, like ChatGPT): a request to make a picture,
// found by its words in Lao, Thai and English (no extra model call, so it adds no wait).
// Words that only look alike are left out: Thai รูปแบบ "form", ภาพรวม "overview", รูปร่าง "shape";
// Lao ຮູບແບບ "form"; English "draw a conclusion" has no picture word.

const PATTERNS: RegExp[] = [
  // Thai: สร้าง/วาด/เจน/ทำ + รูป/ภาพ (not รูปแบบ, รูปร่าง, ภาพรวม, ภาพลักษณ์)
  /(สร้าง|วาด|เจน|ทำ)\s*(รูป|ภาพ)(?!แบบ|ร่าง|รวม|ลักษณ์)/,
  // Lao: ສ້າງ/ແຕ້ມ + ຮູບ/ພາບ (not ຮູບແບບ, ພາບລວມ)
  /(ສ້າງ|ແຕ້ມ)\s*(ຮູບ|ພາບ)(?!ແບບ|ລວມ)/,
  // English: a drawing verb, then a picture word close after it
  /\b(draw|paint|sketch|generate|create|make|render)\b[^.?!\n]{0,40}\b(image|picture|photo|drawing|illustration|painting|art|artwork|wallpaper|logo)s?\b/i,
  // English: "draw me a cat", "paint a sunset" (not "draw a conclusion", "draw the line")
  /^\s*(please\s+)?(draw|paint|sketch)\s+(me\s+)?(a|an|the|some)\s+(?!(conclusion|comparison|distinction|line|lesson|parallel|blank|card|lot)s?\b)/i,
];

export function isDrawRequest(text: string): boolean {
  const t = text.trim();
  return t.length > 0 && t.length <= 1000 && PATTERNS.some((p) => p.test(t));
}
