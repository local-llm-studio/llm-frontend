// Locale-aware formatting with Intl, using the active UI language.

export type DateGroup = "today" | "thisWeek" | "older";

export function dateGroup(iso: string, now = new Date()): DateGroup {
  const d = new Date(iso);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (d >= startOfToday) return "today";
  if (now.getTime() - d.getTime() < 7 * 24 * 3600 * 1000) return "thisWeek";
  return "older";
}

export function formatListDate(iso: string, lang: string, now = new Date()): string {
  const d = new Date(iso);
  const group = dateGroup(iso, now);
  if (group === "today") return new Intl.DateTimeFormat(lang, { hour: "2-digit", minute: "2-digit" }).format(d);
  if (group === "thisWeek") return new Intl.DateTimeFormat(lang, { weekday: "short" }).format(d);
  return new Intl.DateTimeFormat(lang, { dateStyle: "medium" }).format(d);
}

export function formatNumber(value: number, lang: string, digits = 1): string {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value);
}
