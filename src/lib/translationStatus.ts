// Which UI languages are still AI drafts: a language stays "Draft translation" until every P1
// key has been reviewed (pnpm i18n:review-apply) for the current English text.
import { type ReviewState, draftLanguages } from "../../scripts/i18n-lib.mjs";
import en from "@/locales/en.json";
import priority from "@/locales/priority.json";
import reviewState from "@/locales/review-state.json";

const DRAFTS = new Set(draftLanguages(en, priority as Record<string, string>, reviewState as ReviewState));

export function isDraftLanguage(lang: string): boolean {
  return DRAFTS.has(lang);
}
