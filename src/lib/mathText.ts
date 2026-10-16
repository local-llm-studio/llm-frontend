// Prepares model text for remark-math (Phase 11 item 80), outside code only:
// - \( … \) and \[ … \] (what many models write) become $…$ and $$…$$;
// - a dollar amount such as "$5", "$1,000" or "$9.99 each" is escaped, so "$5 and $10" stays text;
// - a line holding only $$ … $$ becomes a block formula.

const CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/g;
// "$" + digits (with , or .) not followed by a letter, "$" or "^": a price, not a formula
const PRICE = /(^|[^\\$\w])\$(?=\d[\d,.]*(?![\d,.]*[A-Za-z$^_{\\]))/g;

function prose(part: string): string {
  return part
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m: string) => `$$${m}$$`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m: string) => `$${m}$`)
    .replace(PRICE, (_, before: string) => `${before}\\$`)
    .replace(/^[ \t]*\$\$([^\n]+?)\$\$[ \t]*$/gm, (_, m: string) => `$$\n${m.trim()}\n$$`);
}

export function prepareMath(text: string): string {
  if (!text.includes("$") && !text.includes("\\(") && !text.includes("\\[")) return text;
  return text
    .split(CODE)
    .map((part, i) => (i % 2 === 1 ? part : prose(part)))
    .join("");
}
