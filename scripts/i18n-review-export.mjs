// pnpm i18n:review-export [--lang lo|th]
// Writes TRANSLATION_REVIEW.<lang>.md: the glossary first, then every string that is not
// reviewed yet, is UNSURE, or whose English text changed since it was reviewed (P1 first).
import { writeFileSync } from "node:fs";
import { arg, isMain, loadAll } from "./i18n-files.mjs";
import { TARGETS, exportReview, formatSummary, summarize } from "./i18n-lib.mjs";

export function runExport(root, langs = TARGETS, date = new Date().toLocaleDateString("sv")) {
  const { p, en, locales, context, priority, glossary, state } = loadAll(root);
  const written = [];
  for (const lang of langs) {
    const md = exportReview({ en, target: locales[lang], lang, context, priority, glossary, state, date });
    writeFileSync(p.review(lang), md, "utf8");
    written.push({ lang, path: p.review(lang), summary: formatSummary(summarize(en, priority, state, lang), lang) });
  }
  return written;
}

if (isMain(import.meta.url)) {
  const lang = arg("lang");
  if (lang && !TARGETS.includes(lang)) {
    console.error(`--lang must be one of ${TARGETS.join(", ")}`);
    process.exit(1);
  }
  for (const w of runExport(undefined, lang ? [lang] : TARGETS)) {
    console.log(`Wrote ${w.path}\n${w.summary}`);
  }
}
