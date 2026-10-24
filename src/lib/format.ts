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

/** Bytes as GB (1 GB = 1024³ bytes, like Windows Explorer), e.g. "11.2". */
export function formatGB(bytes: number, lang: string, digits = 1): string {
  return formatNumber(bytes / 1024 ** 3, lang, digits);
}

/** A time without a zone is taken as UTC (the backend's clock). */
function zoned(iso: string): Date {
  return new Date(/[zZ]|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`);
}

/** Date and time, e.g. for the Activity log. */
export function formatDateTime(iso: string, lang: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "medium" }).format(zoned(iso));
}

/** When a message was written: the time today ("14:32"), else the date and the time. */
export function formatMessageTime(iso: string, lang: string, now = new Date()): string {
  const d = zoned(iso);
  const today = d.toDateString() === now.toDateString();
  return new Intl.DateTimeFormat(lang, today ? { timeStyle: "short" } : { dateStyle: "medium", timeStyle: "short" }).format(d);
}
