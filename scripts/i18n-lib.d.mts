export const TARGETS: string[];
export const STATUSES: string[];
export const PRIORITIES: string[];
export const LENGTH_FACTOR: number;
export interface LogicalEntry {
  forms: Record<string, string>;
  plural: boolean;
}
export type ReviewState = Record<string, Record<string, { status: string; reviewedAt: string; enHash: string; notes?: string }>>;
export interface GlossaryEntry {
  term: string;
  en: string;
  lo?: string;
  th?: string;
  mode: string;
  note?: string;
  review?: Record<string, string>;
}
export function flatten(obj: object, prefix?: string, out?: Record<string, string>): Record<string, string>;
export function logicalKeys(flat: Record<string, string>): Map<string, LogicalEntry>;
export function textOf(entry: LogicalEntry): string;
export function placeholders(text: string): string[];
export function setText(obj: object, key: string, plural: boolean, value: string): void;
export function enHash(text: string): string;
export function check(en: object, other: object, lang: string): string[];
export function checkMeta(en: object, context: object, priority: Record<string, string>): string[];
export function lengthWarnings(other: object, context: object, lang: string, factor?: number): string[];
export function reviewStatus(state: ReviewState, lang: string, key: string, englishText: string): string;
export function isReviewed(state: ReviewState, lang: string, key: string, englishText: string): boolean;
export function draftLanguages(en: object, priority: Record<string, string>, state: ReviewState, langs?: string[]): string[];
export function summarize(en: object, priority: Record<string, string>, state: ReviewState, lang: string): Record<string, Record<string, number>>;
export function formatSummary(rows: Record<string, Record<string, number>>, lang: string): string;
export function parseTables(md: string): { headers: string[]; rows: { cells: Record<string, string>; line: number }[] }[];
export function renderTable(headers: string[], rows: string[][]): string;
export function exportReview(args: {
  en: object;
  target: object;
  lang: string;
  context: object;
  priority: Record<string, string>;
  glossary: GlossaryEntry[];
  state: ReviewState;
  date: string;
}): string;
export function applyReview(args: {
  md: string;
  en: object;
  target: object;
  lang: string;
  glossary: GlossaryEntry[];
  state: ReviewState;
  now: string;
}): { errors: string[]; target: object; glossary: GlossaryEntry[]; state: ReviewState; changes: string[] };
